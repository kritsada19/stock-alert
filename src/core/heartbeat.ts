import type { MarketSession } from "./market-calendar";

export type HealthLevel = "ok" | "warn" | "error" | "idle";
export interface LeaseInfo {
  lastRunAt: Date | null;
  lastStatus: string | null;
}

// ฟังก์ชันสำหรับตรวจสอบสุขภาพของ poll ราคาหุ้น
export function pricePollHealth(
  session: Pick<MarketSession, "isOpen" | "openMin" | "minuteOfDay">,
  lease: LeaseInfo | null,
  now: Date,
  everyMin = 5,
): { level: HealthLevel; text: string } {
  if (lease?.lastStatus === "error")
    return { level: "error", text: "รอบล่าสุดล้มเหลว" };
  if (!session.isOpen) return { level: "idle", text: "ตลาดปิด ไม่ได้เช็กราคา" };
  const limit = everyMin * 3;
  if (session.minuteOfDay - session.openMin < limit)
    return { level: "ok", text: "ตลาดเพิ่งเปิด" };
  if (!lease?.lastRunAt) return { level: "error", text: "ยังไม่เคยรัน" };
  const age = (now.getTime() - lease.lastRunAt.getTime()) / 60_000;
  if (age > limit)
    return { level: "warn", text: `ไม่ได้รันมา ${Math.floor(age)} นาที` };
  if (lease.lastStatus === "ok-with-errors")
    return { level: "warn", text: "รันได้แต่มี error บางส่วน" };
  return { level: "ok", text: "ทำงานปกติ" };
}
