import { prisma } from "../lib/db";
import { getFinnhub } from "../providers";
import { nyDateToDbDate } from "../core/market-calendar";
import { errMsg } from "../core/errors";
import { acquireLease, releaseLease } from "./lease";
import { recordApiUsage } from "./api-usage";
import { flushOutboxWithLease } from "./outbox";
import { flushNewsOutboxWithLease } from "./news-outbox";

export async function syncHolidays() {
  const fh = getFinnhub();
  const before = fh.callCount();
  const list = await fh.getMarketHolidays();
  await recordApiUsage("finnhub", fh.callCount() - before);

  const warnings: string[] = [];
  let upserted = 0;
  for (const h of list) {
    const date = nyDateToDbDate(h.date);
    const existing = await prisma.marketHoliday.findUnique({ where: { date } });
    if (existing?.source.startsWith("seed")) {
      if (existing.closeTimeEt !== h.closeTimeEt) {
        warnings.push(
          `${h.date}: seed=${existing.closeTimeEt ?? "ปิดทั้งวัน"} finnhub=${h.closeTimeEt ?? "ปิดทั้งวัน"} (ใช้ค่า seed)`,
        );
      }
      continue;
    }
    const data = {
      name: h.name,
      closeTimeEt: h.closeTimeEt,
      source: "finnhub",
    };
    await prisma.marketHoliday.upsert({
      where: { date },
      create: { date, ...data },
      update: data,
    });
    upserted++;
  }
  return { fetched: list.length, upserted, warnings };
}

export async function runMaintenance() {
  const lease = await acquireLease("maintenance", 5 * 60_000);
  if (!lease) return { status: "skipped:locked" };
  const errors: string[] = [];
  let holidays: Awaited<ReturnType<typeof syncHolidays>> | undefined;
  try {
    holidays = await syncHolidays();
  } catch (e) {
    errors.push(`holidays: ${errMsg(e)}`);
  }
  let outbox;
  try {
    outbox = await flushOutboxWithLease();
  } catch (e) {
    errors.push(`outbox: ${errMsg(e)}`);
  }
  try {
    await prisma.loginAttempt.deleteMany({
      where: { createdAt: { lt: new Date(Date.now() - 30 * 86_400_000) } },
    });
  } catch (e) {
    errors.push(`login-cleanup: ${errMsg(e)}`);
  }

  try {
    await flushNewsOutboxWithLease();
    await prisma.newsItem.deleteMany({
      where: { publishedAt: { lt: new Date(Date.now() - 90 * 86_400_000) } },
    });
  } catch (e) {
    errors.push(`news: ${errMsg(e)}`);
  }

  const status = errors.length ? "ok-with-errors" : "ok";
  await releaseLease(
    "maintenance",
    lease,
    status,
    errors.join("\n") || undefined,
  );
  return { status, holidays, outbox, errors };
}
