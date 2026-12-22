import { prisma } from "../lib/db";
import { sendTelegram } from "../lib/telegram";
import { HttpError } from "../core/retry";
import { errMsg } from "../core/errors";
import { acquireLease, releaseLease } from "./lease";

export interface OutboxResult { sent: number; failed: number; skipped?: boolean }
const MAX_ATTEMPTS = 8;

export async function flushOutbox(send: (text: string) => Promise<void> = sendTelegram, limit = 20): Promise<OutboxResult> {
  const pending = await prisma.alertEvent.findMany({
    where: { deliveryStatus: "PENDING" },
    orderBy: { triggeredAt: "asc" },
    take: limit,
  });
  let sent = 0;
  let failed = 0;
  for (const ev of pending) {
    try {
      await send(ev.message);
      await prisma.alertEvent.update({
        where: { id: ev.id },
        data: { deliveryStatus: "SENT", deliveredAt: new Date(), attempts: { increment: 1 }, lastError: null },
      });
      sent++;
    } catch (e) {
      const attempts = ev.attempts + 1;
      await prisma.alertEvent.update({
        where: { id: ev.id },
        data: { attempts, lastError: errMsg(e).slice(0, 500), deliveryStatus: attempts >= MAX_ATTEMPTS ? "FAILED" : "PENDING" },
      });
      failed++;
      if (e instanceof HttpError && e.status === 429) break; // โดน rate limit ให้หยุดรอบนี้ไว้ก่อน
    }
  }
  return { sent, failed };
}

export async function flushOutboxWithLease(): Promise<OutboxResult> {
  const lease = await acquireLease("outbox", 2 * 60_000);
  if (!lease) return { sent: 0, failed: 0, skipped: true };
  try {
    const r = await flushOutbox();
    await releaseLease("outbox", lease, `sent=${r.sent} failed=${r.failed}`);
    return r;
  } catch (e) {
    await releaseLease("outbox", lease, "error", errMsg(e));
    throw e;
  }
}