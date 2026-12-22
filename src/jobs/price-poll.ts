import { prisma } from "../lib/db";
import { getEnv } from "../lib/env";
import { getPriceProvider } from "../providers";
import type { Quote } from "../providers/types";
import { evaluatePriceCross } from "../core/price-rule";
import { PriceCrossParams } from "../core/rule-params";
import { formatPriceAlert } from "../core/format";
import { errMsg } from "../core/errors";
import { acquireLease, releaseLease } from "./lease";
import { getSessionFromDb, hasHolidayDataForYear } from "./calendar";
import { recordApiUsage } from "./api-usage";
import { flushOutboxWithLease, type OutboxResult } from "./outbox";

export interface PricePollSummary {
  status: string;
  session?: string;
  symbols: number;
  rules: number;
  triggered: number;
  suppressed: number;
  errors: string[];
  outbox?: OutboxResult;
}

const LEASE_MS = 4 * 60_000;
const empty = (status: string): PricePollSummary =>
  ({ status, symbols: 0, rules: 0, triggered: 0, suppressed: 0, errors: [] });

export async function runPricePoll(opts: { now?: Date; forceOpen?: boolean } = {}): Promise<PricePollSummary> {
  const now = opts.now ?? new Date();
  const lease = await acquireLease("price-poll", LEASE_MS, now);
  if (!lease) return empty("skipped:locked");
  try {
    const s = await pollOnce(now, opts.forceOpen ?? false);
    await releaseLease("price-poll", lease, s.status, s.errors.join("\n") || undefined);
    return s;
  } catch (e) {
    await releaseLease("price-poll", lease, "error", errMsg(e));
    throw e;
  }
}

async function pollOnce(now: Date, forceOpen: boolean): Promise<PricePollSummary> {
  const env = getEnv();
  const summary = empty("ok");
  const session = await getSessionFromDb(now);
  summary.session = `${session.date} ${session.reason}${session.holidayName ? ` (${session.holidayName})` : ""}`;

  const year = Number(session.date.slice(0, 4));
  if (!(await hasHolidayDataForYear(year))) summary.errors.push(`ไม่มีข้อมูลวันหยุดของปี ${year}`);

  if (!forceOpen && !session.inPollWindow) {
    summary.status = `skipped:${session.reason}`;
    return summary;
  }

  const rules = await prisma.alertRule.findMany({
    where: { enabled: true, type: "PRICE_CROSS", ticker: { enabled: true } },
    include: { ticker: true },
  });
  const symbols = [...new Set(rules.map((r) => r.ticker.symbol))];
  summary.rules = rules.length;
  summary.symbols = symbols.length;

  const provider = getPriceProvider();
  const callsBefore = provider.callCount();
  const quotes = new Map<string, Quote>();
  for (const s of symbols) {
    try {
      quotes.set(s, await provider.getQuote(s));
    } catch (e) {
      summary.errors.push(`${s}: ${errMsg(e)}`);
    }
  }
  await recordApiUsage(provider.name, provider.callCount() - callsBefore, now);

  for (const rule of rules) {
    const symbol = rule.ticker.symbol;
    const quote = quotes.get(symbol);
    if (!quote) continue;

    const params = PriceCrossParams.safeParse(rule.params);
    if (!params.success) {
      summary.errors.push(`กฎ ${rule.id}: params ไม่ถูกต้อง`);
      continue;
    }
    const target = params.data.target;
    const cooldownMinutes = rule.cooldownMinutes ?? env.DEFAULT_COOLDOWN_MINUTES;
    const r = evaluatePriceCross(
      { direction: rule.direction, target, state: rule.state, cooldownUntil: rule.cooldownUntil, cooldownMinutes },
      quote.price,
      now,
    );
    if (r.suppressedByCooldown) summary.suppressed++;

    if (!r.trigger || !r.crossed) {
      await prisma.alertRule.updateMany({
        where: { id: rule.id, version: rule.version },
        data: { state: r.nextState, lastPrice: quote.price },
      });
      continue;
    }

    const version = rule.version + 1;
    const message = formatPriceAlert({
      symbol, crossed: r.crossed, target, price: quote.price,
      changePct: quote.changePct, at: now, cooldownMinutes, note: rule.note,
    });

    const created = await prisma.$transaction(async (tx) => {
      const upd = await tx.alertRule.updateMany({
        where: { id: rule.id, version: rule.version }, // optimistic lock
        data: {
          state: r.nextState, lastPrice: quote.price, version,
          lastTriggeredAt: now, cooldownUntil: r.nextCooldownUntil,
        },
      });
      if (upd.count === 0) return null; // กฎถูกแก้ระหว่างรอบ ให้ประเมินใหม่รอบหน้า
      return tx.alertEvent.create({
        data: {
          ruleId: rule.id, symbol, ruleType: "PRICE_CROSS",
          dedupeKey: `${rule.id}:v${version}`,
          message, triggeredAt: now,
          snapshot: {
            price: quote.price, target, crossed: r.crossed, changePct: quote.changePct,
            quoteAt: quote.at.toISOString(), provider: provider.name,
          },
        },
      });
    });
    if (created) summary.triggered++;
  }

  try {
    summary.outbox = await flushOutboxWithLease();
  } catch (e) {
    summary.errors.push(`outbox: ${errMsg(e)}`);
  }
  if (summary.errors.length) summary.status = "ok-with-errors";
  return summary;
}