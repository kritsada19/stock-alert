import { PrismaClientKnownRequestError } from "@prisma/client/runtime/library";
import { prisma } from "../lib/db";

/** คืนค่า leaseUntil ถ้าได้ lease และคืน null ถ้ามีงานเดียวกันรันอยู่ */
export async function acquireLease(job: string, ttlMs: number, now = new Date()): Promise<Date | null> {
  const until = new Date(now.getTime() + ttlMs);
  const upd = await prisma.jobLease.updateMany({
    where: { job, leaseUntil: { lt: now } },
    data: { leaseUntil: until },
  });
  if (upd.count === 1) return until;
  try {
    await prisma.jobLease.create({ data: { job, leaseUntil: until } });
    return until;
  } catch (e) {
    if (e instanceof PrismaClientKnownRequestError && e.code === "P2002") return null;
    throw e;
  }
}

export async function releaseLease(job: string, until: Date, status: string, error?: string) {
  const now = new Date();
  await prisma.jobLease.updateMany({
    where: { job, leaseUntil: until },
    data: { leaseUntil: now, lastRunAt: now, lastStatus: status.slice(0, 200), lastError: error?.slice(0, 1000) ?? null },
  });
}