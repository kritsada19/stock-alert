import { prisma } from "../lib/db";
import { dbDateToIso } from "../core/market-calendar";
import type { BarLite } from "../core/indicator-rule";
import type { DailyBarDto } from "../providers/twelvedata";

/** upsert หลายแท่งใน query เดียว (backfill 1,000 แท่งจะได้ไม่ต้องยิง DB 1,000 ครั้ง) */
export async function upsertDailyBars(
  tickerId: string,
  bars: DailyBarDto[],
): Promise<number> {
  if (!bars.length) return 0;
  return prisma.$executeRaw`
    INSERT INTO "DailyBar" ("tickerId", "date", "open", "high", "low", "close", "volume", "fetchedAt")
    SELECT ${tickerId}, t.d::date, t.o, t.h, t.l, t.c, t.v::bigint, now()
    FROM unnest(
      ${bars.map((b) => b.date)}::text[],
      ${bars.map((b) => b.open)}::float8[],
      ${bars.map((b) => b.high)}::float8[],
      ${bars.map((b) => b.low)}::float8[],
      ${bars.map((b) => b.close)}::float8[],
      ${bars.map((b) => b.volume)}::float8[]
    ) AS t(d, o, h, l, c, v)
    ON CONFLICT ("tickerId", "date") DO UPDATE SET
      "open" = EXCLUDED."open", "high" = EXCLUDED."high", "low" = EXCLUDED."low",
      "close" = EXCLUDED."close", "volume" = EXCLUDED."volume", "fetchedAt" = EXCLUDED."fetchedAt"`;
}

export async function loadCloses(
  tickerId: string,
  limit = 1500,
): Promise<BarLite[]> {
  const rows = await prisma.dailyBar.findMany({
    where: { tickerId },
    orderBy: { date: "desc" },
    take: limit,
    select: { date: true, close: true },
  });
  return rows
    .reverse()
    .map((r) => ({ date: dbDateToIso(r.date), close: r.close }));
}
