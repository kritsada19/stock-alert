import type { Prisma, Ticker } from "@prisma/client";
import { prisma } from "../lib/db";
import { getFinnhub } from "../providers";
import type { NewsDto } from "../providers/finnhub";
import { HttpError } from "../core/retry";
import { errMsg } from "../core/errors";
import { createNewsMatcher } from "../core/news-filter";
import { urlHash } from "../core/url";
import { acquireLease, releaseLease } from "./lease";
import { recordApiUsage } from "./api-usage";
import { flushNewsOutboxWithLease, type NewsOutboxResult } from "./news-outbox";

export interface NewsPollSummary {
  status: string;
  tickers: number;
  fetched: number;
  matched: number;
  inserted: number;
  started: string[];
  errors: string[];
  outbox?: NewsOutboxResult;
}

const LEASE_MS = 4 * 60_000;
const OVERLAP_MS = 6 * 3_600_000; // ข่าวบางชิ้นเข้าระบบช้ากว่าเวลาเผยแพร่ จึงดึงซ้อนช่วงเดิมไว้ แล้วกันซ้ำด้วย DB
const MAX_WINDOW_MS = 3 * 86_400_000;
const isoDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const empty = (): NewsPollSummary => ({
  status: "ok",
  tickers: 0,
  fetched: 0,
  matched: 0,
  inserted: 0,
  started: [],
  errors: [],
});

export async function runNewsPoll(
  opts: { now?: Date } = {},
): Promise<NewsPollSummary> {
  const now = opts.now ?? new Date();
  const lease = await acquireLease("news-poll", LEASE_MS, now);
  if (!lease) return { ...empty(), status: "skipped:locked" };
  try {
    const s = await pollOnce(now);
    await releaseLease(
      "news-poll",
      lease,
      s.status,
      s.errors.join("\n") || undefined,
    );
    return s;
  } catch (e) {
    await releaseLease("news-poll", lease, "error", errMsg(e));
    throw e;
  }
}

async function pollOnce(now: Date): Promise<NewsPollSummary> {
  const s = empty();
  const tickers = await prisma.ticker.findMany({
    where: {
      enabled: true,
      newsEnabled: true,
      newsKeywords: { isEmpty: false },
    }, // ไม่มีคีย์เวิร์ด = ไม่ดึง (16B)
    orderBy: { symbol: "asc" },
  });
  s.tickers = tickers.length;
  if (tickers.length) await fetchAll(tickers, now, s);
  else s.status = "ok:no-news-tickers";

  try {
    s.outbox = await flushNewsOutboxWithLease();
  } catch (e) {
    s.errors.push(`outbox: ${errMsg(e)}`);
  }
  if (s.errors.length) s.status = "ok-with-errors";
  return s;
}

async function fetchAll(tickers: Ticker[], now: Date, s: NewsPollSummary) {
  let fh: ReturnType<typeof getFinnhub>;
  try {
    fh = getFinnhub();
  } catch (e) {
    s.errors.push(errMsg(e));
    return;
  }
  const before = fh.callCount();
  const nowMs = now.getTime();
  try {
    for (const t of tickers) {
      // ไม่มีจุดเริ่ม (เช่น เปิดผ่าน DB โดยตรง): ตั้งเป็นตอนนี้ และไม่ส่งข่าวเก่า
      if (!t.newsSince) {
        await prisma.ticker.updateMany({
          where: { id: t.id, newsSince: null },
          data: { newsSince: now, newsLastFetchedAt: null },
        });
        s.started.push(t.symbol);
        continue;
      }
      const since = t.newsSince.getTime();
      const cutoff = Math.max(
        since,
        nowMs - MAX_WINDOW_MS,
        t.newsLastFetchedAt
          ? t.newsLastFetchedAt.getTime() - OVERLAP_MS
          : since,
      );

      let items: NewsDto[];
      try {
        // docs ไม่ระบุ timezone ของ from/to จึงดึงเผื่อ 1 วัน แล้วกรองด้วย timestamp
        items = await fh.getCompanyNews(
          t.symbol,
          isoDay(cutoff - 86_400_000),
          isoDay(nowMs),
        );
      } catch (e) {
        s.errors.push(`${t.symbol}: ${errMsg(e)}`);
        if (e instanceof HttpError && e.status === 429) break;
        continue;
      }
      s.fetched += items.length;

      const match = createNewsMatcher(t.newsKeywords, t.newsExcludeKeywords);
      const seen = new Set<string>();
      const rows: Prisma.NewsItemCreateManyInput[] = [];
      for (const n of items) {
        const ts = n.publishedAt.getTime();
        if (ts < cutoff || ts > nowMs + 10 * 60_000) continue;
        const m = match(n);
        if (!m.pass) continue;
        const hash = urlHash(n.url);
        if (seen.has(hash)) continue;
        seen.add(hash);
        rows.push({
          tickerId: t.id,
          provider: "finnhub",
          externalId: n.externalId,
          urlHash: hash,
          headline: n.headline.slice(0, 1000),
          summary: n.summary ? n.summary.slice(0, 4000) : null,
          url: n.url.slice(0, 2000),
          source: n.source || null,
          related: n.related || null,
          publishedAt: n.publishedAt,
          matchedKeywords: m.matched,
        });
      }
      s.matched += rows.length;
      if (rows.length) {
        // unique (tickerId, externalId) และ (tickerId, urlHash) กันข่าวเดิมซ้ำ
        s.inserted += (
          await prisma.newsItem.createMany({ data: rows, skipDuplicates: true })
        ).count;
      }
      // ถ้าการตั้งค่าข่าวถูกแก้ระหว่างรอบ (newsSince เปลี่ยน) จะไม่ทับค่า
      await prisma.ticker.updateMany({
        where: { id: t.id, newsSince: t.newsSince },
        data: { newsLastFetchedAt: now },
      });
    }
  } finally {
    await recordApiUsage("finnhub", fh.callCount() - before, now);
  }
}
