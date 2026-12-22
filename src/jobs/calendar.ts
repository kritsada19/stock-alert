import { prisma } from "../lib/db";
import { getMarketSession, nyDateToDbDate, nyParts } from "../core/market-calendar";

export async function getSessionFromDb(now: Date) {
  const { date } = nyParts(now);
  const h = await prisma.marketHoliday.findUnique({ where: { date: nyDateToDbDate(date) } });
  return getMarketSession(now, h ? { name: h.name, closeTimeEt: h.closeTimeEt } : null);
}

export async function hasHolidayDataForYear(year: number): Promise<boolean> {
  const n = await prisma.marketHoliday.count({
    where: { date: { gte: new Date(`${year}-01-01T00:00:00Z`), lt: new Date(`${year + 1}-01-01T00:00:00Z`) } },
  });
  return n > 0;
}