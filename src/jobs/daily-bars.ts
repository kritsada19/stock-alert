import type { AlertRule, Ticker } from "@prisma/client";
import { prisma } from "../lib/db";
import { getEnv } from "../lib/env";
import { getTwelveData } from "../providers";
import { HttpError } from "../core/retry";
import { errMsg } from "../core/errors";
import {
  addDaysIso,
  dbDateToIso,
  lastCompletedSessionDate,
  nyDateToDbDate,
  nyParts,
  type HolidayInfo,
} from "../core/market-calendar";
import { INDICATOR_TYPES, parseIndicatorParams } from "../core/rule-params";
import { evaluateIndicatorRule, recommendedBars } from "../core/indicator-rule";
import { describeRule } from "../core/rule-describe";
import { formatIndicatorAlert } from "../core/format";
import { acquireLease, releaseLease } from "./lease";
import { getApiUsage, recordApiUsage } from "./api-usage";
import { loadCloses, upsertDailyBars } from "./bars";
import { flushOutboxWithLease, type OutboxResult } from "./outbox";

export interface DailyBarsSummary {
  status: string;
  expectedDate?: string;
  fetched: number;
  upToDate: number;
  waiting: number;
  rulesEvaluated: number;
  triggered: number;
  errors: string[];
  warnings: string[];
  outbox?: OutboxResult;
}
type TickerWithRules = Ticker & { rules: AlertRule[] };

const LEASE_MS = 4 * 60_000;
const MAX_CATCH_UP = 5;
const INCREMENTAL_SIZE = 30;

const emptySummary = (): DailyBarsSummary => ({
  status: "ok",
  fetched: 0,
  upToDate: 0,
  waiting: 0,
  rulesEvaluated: 0,
  triggered: 0,
  errors: [],
  warnings: [],
});
const daysBetween = (a: string, b: string) =>
  (Date.parse(b) - Date.parse(a)) / 86_400_000;

export async function runDailyBars(
  opts: { now?: Date } = {},
): Promise<DailyBarsSummary> {
  const now = opts.now ?? new Date();
  const lease = await acquireLease("daily-bars", LEASE_MS, now);
  if (!lease) return { ...emptySummary(), status: "skipped:locked" };
  try {
    const s = await runOnce(now);
    await releaseLease(
      "daily-bars",
      lease,
      s.status,
      s.errors.join("\n") || undefined,
    );
    return s;
  } catch (e) {
    await releaseLease("daily-bars", lease, "error", errMsg(e));
    throw e;
  }
}

async function holidayMap(now: Date): Promise<Map<string, HolidayInfo>> {
  const today = nyParts(now).date;
  const rows = await prisma.marketHoliday.findMany({
    where: {
      date: {
        gte: nyDateToDbDate(addDaysIso(today, -20)),
        lte: nyDateToDbDate(today),
      },
    },
  });
  return new Map(
    rows.map((r) => [
      dbDateToIso(r.date),
      { name: r.name, closeTimeEt: r.closeTimeEt },
    ]),
  );
}

async function runOnce(now: Date): Promise<DailyBarsSummary> {
  const env = getEnv();
  const s = emptySummary();
  const expected = lastCompletedSessionDate(
    now,
    await holidayMap(now),
    env.BARS_READY_AFTER_CLOSE_MIN,
  );
  s.expectedDate = expected;

  const indicatorRule = { enabled: true, type: { in: INDICATOR_TYPES } };
  const tickers = await prisma.ticker.findMany({
    where: { enabled: true, rules: { some: indicatorRule } },
    include: { rules: { where: indicatorRule } },
  });
  if (!tickers.length) {
    s.status = "skipped:no-indicator-rules";
    return s;
  }

  const latest = new Map<string, string | null>(
    tickers.map((t) => [t.id, null]),
  );
  const groups = await prisma.dailyBar.groupBy({
    by: ["tickerId"],
    where: { tickerId: { in: tickers.map((t) => t.id) } },
    _max: { date: true },
  });
  for (const g of groups)
    latest.set(g.tickerId, g._max.date ? dbDateToIso(g._max.date) : null);

  // หุ้นใหม่ (ยังไม่มีแท่ง) มาก่อน ตามด้วยหุ้นที่แท่งเก่าที่สุด
  const stale = tickers
    .filter((t) => (latest.get(t.id) ?? "") < expected)
    .sort((a, b) =>
      (latest.get(a.id) ?? "").localeCompare(latest.get(b.id) ?? ""),
    );
  s.upToDate = tickers.length - stale.length;
  if (stale.length) await fetchStale(stale, latest, expected, now, s);

  for (const t of tickers) {
    try {
      await evaluateTicker(t, latest.get(t.id) ?? null, now, s);
    } catch (e) {
      s.errors.push(`${t.symbol} ประเมิน: ${errMsg(e)}`);
    }
  }

  try {
    s.outbox = await flushOutboxWithLease();
  } catch (e) {
    s.errors.push(`outbox: ${errMsg(e)}`);
  }
  if (s.errors.length) s.status = "ok-with-errors";
  else if (s.waiting) s.status = "ok-waiting";
  return s;
}

async function fetchStale(
  stale: TickerWithRules[],
  latest: Map<string, string | null>,
  expected: string,
  now: Date,
  s: DailyBarsSummary,
) {
  const env = getEnv();
  const used = await getApiUsage("twelvedata", now);
  const budget = Math.min(
    env.BARS_MAX_PER_RUN,
    env.TWELVEDATA_DAILY_BUDGET - used,
  );
  if (budget <= 0) {
    s.warnings.push(
      `ใช้ Twelve Data วันนี้ไป ${used} ครั้ง ถึงงบ ${env.TWELVEDATA_DAILY_BUDGET} แล้ว`,
    );
    return;
  }
  if (stale.length > budget)
    s.warnings.push(
      `รอบนี้ดึงได้ ${budget} จาก ${stale.length} หุ้น ที่เหลือรอรอบถัดไป`,
    );

  let td: ReturnType<typeof getTwelveData>;
  try {
    td = getTwelveData();
  } catch (e) {
    s.errors.push(errMsg(e));
    return;
  }
  const before = td.callCount();
  try {
    for (const t of stale.slice(0, budget)) {
      const last = latest.get(t.id) ?? null;
      const size =
        last && daysBetween(last, expected) <= 20
          ? INCREMENTAL_SIZE
          : env.BARS_BACKFILL;
      try {
        // เก็บเฉพาะแท่งที่ปิดแล้ว (ตัดแท่งของวันที่ตลาดยังเปิดอยู่ทิ้ง)
        const bars = (await td.getDailyBars(t.symbol, size)).filter(
          (b) => b.date <= expected,
        );
        await upsertDailyBars(t.id, bars);
        s.fetched++;
        const newest = bars.length ? bars[bars.length - 1].date : null;
        const merged = newest && (!last || newest > last) ? newest : last;
        latest.set(t.id, merged);
        if (!merged || merged < expected) s.waiting++;
      } catch (e) {
        s.errors.push(`${t.symbol}: ${errMsg(e)}`);
        if (e instanceof HttpError && e.status === 429) {
          s.warnings.push(
            "Twelve Data แจ้ง rate limit หยุดดึงรอบนี้ รอรอบถัดไป",
          );
          break;
        }
      }
    }
  } finally {
    await recordApiUsage("twelvedata", td.callCount() - before, now);
  }
}

async function evaluateTicker(
  t: TickerWithRules,
  latestDate: string | null,
  now: Date,
  s: DailyBarsSummary,
) {
  if (!latestDate) return;
  const due = t.rules.filter(
    (r) => !r.lastBarDate || dbDateToIso(r.lastBarDate) < latestDate,
  );
  if (!due.length) return;
  const bars = await loadCloses(t.id);
  if (!bars.length) return;
  const latestBar = bars[bars.length - 1].date;

  for (const rule of due) {
    const ip = parseIndicatorParams(rule.type, rule.params);
    if (!ip) {
      s.errors.push(`${t.symbol} กฎ ${rule.id}: params ไม่ถูกต้อง`);
      continue;
    }
    s.rulesEvaluated++;
    const prevDate = rule.lastBarDate ? dbDateToIso(rule.lastBarDate) : null;
    const r = evaluateIndicatorRule(
      { ...ip, direction: rule.direction, lastBarDate: prevDate },
      bars,
      MAX_CATCH_UP,
    );
    const label = `${t.symbol} ${describeRule(rule)}`;

    if (r.insufficient) {
      s.warnings.push(`${label}: แท่งไม่พอคำนวณ (${bars.length} แท่ง)`);
      continue;
    }
    if (r.skippedBars)
      s.warnings.push(
        `${label}: ข้าม ${r.skippedBars} แท่งเก่า (ย้อนหลังได้ไม่เกิน ${MAX_CATCH_UP} แท่ง)`,
      );
    if (!prevDate && bars.length < recommendedBars(ip)) {
      s.warnings.push(
        `${label}: มี ${bars.length} แท่ง น้อยกว่าที่แนะนำ ${recommendedBars(ip)} ค่าอาจต่างจาก TradingView`,
      );
    }

    const created = await prisma.$transaction(async (tx) => {
      const upd = await tx.alertRule.updateMany({
        where: { id: rule.id, version: rule.version }, // ถ้ากฎถูกแก้ระหว่างรอบ ให้ข้ามไป
        data: {
          state: r.state,
          lastBarDate: r.lastBarDate ? nyDateToDbDate(r.lastBarDate) : null,
          ...(r.events.length ? { lastTriggeredAt: now } : {}),
        },
      });
      if (upd.count === 0 || r.events.length === 0) return 0;
      const res = await tx.alertEvent.createMany({
        data: r.events.map((ev) => ({
          ruleId: rule.id,
          symbol: t.symbol,
          ruleType: rule.type,
          dedupeKey: `${rule.id}:bar:${ev.date}`,
          message: formatIndicatorAlert({
            symbol: t.symbol,
            headline: describeRule({
              type: rule.type,
              direction: ev.crossed,
              params: rule.params,
            }),
            crossed: ev.crossed,
            barDate: ev.date,
            close: ev.close,
            values: ev.values,
            evaluatedAt: now,
            late: ev.date !== latestBar,
            note: rule.note,
          }),
          snapshot: {
            barDate: ev.date,
            close: ev.close,
            values: ev.values,
            crossed: ev.crossed,
            params: ip.params,
            provider: "twelvedata",
          },
          triggeredAt: now,
        })),
        skipDuplicates: true, // dedupeKey ซ้ำ = เคยเตือนแท่งนี้แล้ว
      });
      return res.count;
    });
    s.triggered += created;
  }
}
