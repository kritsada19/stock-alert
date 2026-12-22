import { describe, it, expect } from "vitest";
import {
  planRuleUpdate,
  rulePatchFields,
  type EditableRule,
} from "./rule-edit";

const last = new Date("2026-12-22T15:00:00Z");
const base: EditableRule & { lastTriggeredAt: Date | null } = {
  type: "PRICE_CROSS",
  direction: "UP",
  params: { target: 200 },
  enabled: true,
  cooldownMinutes: null,
  lastTriggeredAt: last,
};
const after = (p: Partial<EditableRule>): EditableRule => ({ ...base, ...p });

describe("planRuleUpdate", () => {
  it("เปลี่ยนเป้า → รีเซ็ตสถานะ", () => {
    expect(
      planRuleUpdate(base, after({ params: { target: 210 } }), 240),
    ).toEqual({ resetState: true });
  });
  it("เปลี่ยนทิศ หรือเปิด/ปิด → รีเซ็ต", () => {
    expect(
      planRuleUpdate(base, after({ direction: "DOWN" }), 240).resetState,
    ).toBe(true);
    expect(
      planRuleUpdate(base, after({ enabled: false }), 240).resetState,
    ).toBe(true);
  });
  it("ลำดับ key ใน params ไม่มีผล", () => {
    const b = { ...base, params: { fast: 12, slow: 26 } };
    expect(
      planRuleUpdate(b, after({ params: { slow: 26, fast: 12 } }), 240),
    ).toEqual({ resetState: false });
  });
  it("แก้แค่โน้ต → ไม่แตะสถานะ", () => {
    expect(planRuleUpdate(base, after({}), 240)).toEqual({ resetState: false });
  });
  it("ลดช่วงพัก → คำนวณจากเวลาที่เตือนล่าสุด", () => {
    expect(planRuleUpdate(base, after({ cooldownMinutes: 60 }), 240)).toEqual({
      resetState: false,
      cooldownUntil: new Date(last.getTime() + 60 * 60_000),
    });
  });
  it("ตั้งพัก 0 → ล้างช่วงพัก", () => {
    expect(planRuleUpdate(base, after({ cooldownMinutes: 0 }), 240)).toEqual({
      resetState: false,
      cooldownUntil: null,
    });
  });
  it("null (ค่าเริ่มต้น 240) กับ 240 ถือว่าเท่ากัน", () => {
    expect(planRuleUpdate(base, after({ cooldownMinutes: 240 }), 240)).toEqual({
      resetState: false,
    });
  });
});

describe("rulePatchFields", () => {
  it("แปลงแผนเป็น field ที่ต้องอัปเดต", () => {
    expect(rulePatchFields({ resetState: true })).toMatchObject({
      state: "UNKNOWN",
      cooldownUntil: null,
    });
    expect(rulePatchFields({ resetState: false })).toEqual({});
  });
});
