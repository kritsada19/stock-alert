import { prisma } from "../lib/db";
import { getEnv } from "../lib/env";
import { sendTelegram } from "../lib/telegram";
import { HttpError } from "../core/retry";
import { errMsg } from "../core/errors";
import { createRateLimiter } from "../core/rate-limiter";
import { planNewsSend } from "../core/news-plan";
import { formatNewsMessage } from "../core/format";
import { acquireLease, releaseLease } from "./lease";
import { translateNews } from "../providers/translate";
import { getNewsLang } from "../lib/settings";

export interface NewsOutboxResult {
  sent: number;
  failed: number;
  skipped: number;
  locked?: boolean;
}
const MAX_ATTEMPTS = 5;

export async function flushNewsOutbox(
  send: (t: string) => Promise<void> = sendTelegram,
  now = new Date(),
): Promise<NewsOutboxResult> {
  const env = getEnv();
  const result: NewsOutboxResult = { sent: 0, failed: 0, skipped: 0 };
  const rows = await prisma.newsItem.findMany({
    where: { status: "PENDING" },
    orderBy: { publishedAt: "asc" },
    take: 200,
    include: { ticker: { select: { symbol: true } } },
  });
  if (!rows.length) return result;

  const pending = rows.map((r) => ({ ...r, symbol: r.ticker.symbol }));
  const sent = await prisma.newsItem.findMany({
    where: {
      status: "SENT",
      urlHash: { in: [...new Set(pending.map((p) => p.urlHash))] },
    },
    select: { urlHash: true },
  });
  const plan = planNewsSend(
    pending,
    new Set(sent.map((x) => x.urlHash)),
    now,
    env.NEWS_MAX_AGE_HOURS * 3_600_000,
    env.NEWS_MAX_PER_RUN,
  );

  const skip = async (ids: string[], reason: string) => {
    if (!ids.length) return;
    const r = await prisma.newsItem.updateMany({
      where: { id: { in: ids }, status: "PENDING" },
      data: { status: "SKIPPED", skipReason: reason },
    });
    result.skipped += r.count;
  };
  await skip(plan.duplicateIds, "ส่งแล้วในหุ้นอื่น");
  await skip(plan.staleIds, `ค้างส่งเกิน ${env.NEWS_MAX_AGE_HOURS} ชม.`);

  const limiter = createRateLimiter([{ max: 1, windowMs: 1_100 }]); // Telegram: ประมาณ 1 ข้อความ/วินาทีต่อแชต
  for (const g of plan.groups) {
    const ids = g.rows.map((r) => r.id);
    await limiter.acquire();
    try {
      const lang = await getNewsLang();
      const tr = await translateNews(g.primary, lang);
      const text = formatNewsMessage({
        symbols: g.symbols, // ชื่อหุ้นไม่ถูกแปล
        headline: tr.headline,
        summary: tr.summary,
        url: g.primary.url,
        source: g.primary.source,
        publishedAt: g.primary.publishedAt,
      });

      // ส่งข้อความไป Telegram ก่อนเปลี่ยนสถานะเป็น SENT
      await send(text);

      await prisma.newsItem.updateMany({
        where: { id: { in: ids }, status: "PENDING" },
        data: {
          status: "SENT",
          sentAt: new Date(),
          attempts: { increment: 1 },
          lastError: null,
        },
      });
      result.sent++;
    } catch (e) {
      const attempts = Math.max(...g.rows.map((r) => r.attempts)) + 1;
      await prisma.newsItem.updateMany({
        where: { id: { in: ids }, status: "PENDING" },
        data: {
          attempts,
          lastError: errMsg(e).slice(0, 500),
          status: attempts >= MAX_ATTEMPTS ? "FAILED" : "PENDING",
        },
      });
      result.failed++;
      if (e instanceof HttpError && e.status === 429) break;
    }
  }
  return result;
}

export async function flushNewsOutboxWithLease(): Promise<NewsOutboxResult> {
  const lease = await acquireLease("news-outbox", 3 * 60_000);
  if (!lease) return { sent: 0, failed: 0, skipped: 0, locked: true };
  try {
    const r = await flushNewsOutbox();
    await releaseLease(
      "news-outbox",
      lease,
      `sent=${r.sent} failed=${r.failed} skipped=${r.skipped}`,
    );
    return r;
  } catch (e) {
    await releaseLease("news-outbox", lease, "error", errMsg(e));
    throw e;
  }
}
