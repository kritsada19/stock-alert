"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireUser } from "@/server/auth-guard";
import { flushOutboxWithLease } from "@/jobs/outbox";

export async function retryEvent(id: string): Promise<void> {
  await requireUser();
  const r = await prisma.alertEvent.updateMany({
    where: { id, deliveryStatus: { not: "SENT" } }, // ไม่ส่งซ้ำรายการที่ส่งสำเร็จแล้ว
    data: { deliveryStatus: "PENDING", attempts: 0, lastError: null },
  });
  if (r.count) {
    try {
      await flushOutboxWithLease();
    } catch {
      /* ส่งไม่ได้ก็ค้าง PENDING ไว้ให้รอบถัดไป */
    }
  }
  revalidatePath("/history");
  revalidatePath("/");
}
