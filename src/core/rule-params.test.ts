import { describe, it, expect } from "vitest";
import { RuleForm, SymbolSchema, toRuleData } from "./rule-params";

describe("RuleForm", () => {
  it("แปลงค่าจากฟอร์ม", () => {
    const f = RuleForm.parse({
      type: "PRICE_CROSS",
      direction: "UP",
      target: "201.5",
      cooldownMinutes: "",
      note: "  ",
    });
    expect(f).toEqual({
      type: "PRICE_CROSS",
      direction: "UP",
      target: 201.5,
      cooldownMinutes: null,
      note: null,
    });
    expect(toRuleData(f)).toMatchObject({
      params: { target: 201.5 },
      cooldownMinutes: null,
    });
  });
  it("ค่าที่ไม่ถูกต้องได้ข้อความภาษาไทย", () => {
    const r = RuleForm.safeParse({
      type: "PRICE_CROSS",
      direction: "UP",
      target: "0",
      cooldownMinutes: "1.5",
    });
    expect(r.success).toBe(false);
    const msgs = r.success
      ? []
      : r.error.issues.map((i) => i.message).join("|");
    expect(msgs).toContain("มากกว่า 0");
    expect(msgs).toContain("จำนวนเต็ม");
  });
});

describe("SymbolSchema", () => {
  it("ตัดช่องว่างและแปลงเป็นตัวใหญ่", () => {
    expect(SymbolSchema.parse(" brk.b ")).toBe("BRK.B");
    expect(SymbolSchema.safeParse("1ABC").success).toBe(false);
  });
});
