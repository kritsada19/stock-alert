import { prisma } from "../lib/db";

export async function recordApiUsage(
  provider: string,
  count: number,
  now = new Date(),
) {
  if (count <= 0) return;
  const day = now.toISOString().slice(0, 10); // วันตามเวลา UTC
  await prisma.apiUsage.upsert({
    where: { provider_day: { provider, day } },
    create: { provider, day, count },
    update: { count: { increment: count } },
  });
}

export async function getApiUsage(
  provider: string,
  now = new Date(),
): Promise<number> {
  const r = await prisma.apiUsage.findUnique({
    where: { provider_day: { provider, day: now.toISOString().slice(0, 10) } },
  });
  return r?.count ?? 0;
}
