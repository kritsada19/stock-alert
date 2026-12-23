import { describe, it, expect } from "vitest";
import {
  parseIndicatorParams,
  RuleForm,
  SymbolSchema,
  toRuleData,
} from "./rule-params";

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

describe("กฎ indicator", () => {
  it("EMA: fast ต้องน้อยกว่า slow", () => {
    const r = RuleForm.safeParse({
      type: "EMA_CROSS",
      direction: "UP",
      fast: "26",
      slow: "12",
    });
    expect(r.success).toBe(false);
    expect(r.success ? "" : r.error.issues[0].message).toContain(
      "fast ต้องน้อยกว่า slow",
    );
  });
  it("RSI และ MACD แปลงเป็น params", () => {
    const rsiF = RuleForm.parse({
      type: "RSI_LEVEL",
      direction: "DOWN",
      period: "14",
      level: "30",
    });
    expect(toRuleData(rsiF)).toMatchObject({
      type: "RSI_LEVEL",
      params: { period: 14, level: 30 },
      cooldownMinutes: null,
    });
    const m = RuleForm.parse({
      type: "MACD_CROSS",
      direction: "BOTH",
      fast: "12",
      slow: "26",
      signal: "9",
      mode: "ZERO",
    });
    expect(toRuleData(m).params).toEqual({
      fast: 12,
      slow: 26,
      signal: 9,
      mode: "ZERO",
    });
  });
  it("ระดับ RSI ต้องอยู่ระหว่าง 0–100", () => {
    expect(
      RuleForm.safeParse({
        type: "RSI_LEVEL",
        direction: "UP",
        period: "14",
        level: "100",
      }).success,
    ).toBe(false);
  });
  it("parseIndicatorParams", () => {
    expect(parseIndicatorParams("EMA_CROSS", { fast: 12, slow: 26 })).toEqual({
      type: "EMA_CROSS",
      params: { fast: 12, slow: 26 },
    });
    expect(
      parseIndicatorParams("EMA_CROSS", { fast: 26, slow: 12 }),
    ).toBeNull();
    expect(parseIndicatorParams("PRICE_CROSS", { target: 1 })).toBeNull();
  });
});
