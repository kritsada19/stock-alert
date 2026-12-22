import { describe, it, expect } from "vitest";
import { pricePollHealth } from "./heartbeat";

const now = new Date("2026-12-22T15:00:00Z");
const ago = (m: number) => new Date(now.getTime() - m * 60_000);
const open = { isOpen: true, openMin: 570, minuteOfDay: 600 };

describe("pricePollHealth", () => {
  it("ตลาดปิด → idle", () => {
    expect(pricePollHealth({ ...open, isOpen: false }, null, now).level).toBe("idle");
  });
  it("รันล่าสุด 3 นาทีก่อน → ok", () => {
    expect(pricePollHealth(open, { lastRunAt: ago(3), lastStatus: "ok" }, now).level).toBe("ok");
  });
  it("ไม่ได้รัน 20 นาที → warn", () => {
    expect(pricePollHealth(open, { lastRunAt: ago(20), lastStatus: "ok" }, now).level).toBe("warn");
  });
  it("ตลาดเพิ่งเปิดยังไม่มีรอบ → ok", () => {
    expect(pricePollHealth({ ...open, minuteOfDay: 575 }, null, now).level).toBe("ok");
  });
  it("เปิดมานานแต่ไม่เคยรัน หรือรอบล่าสุด error → error", () => {
    expect(pricePollHealth(open, null, now).level).toBe("error");
    expect(pricePollHealth(open, { lastRunAt: ago(1), lastStatus: "error" }, now).level).toBe("error");
  });
});