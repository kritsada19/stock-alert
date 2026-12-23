import { describe, it, expect } from "vitest";
import { describeRule } from "./rule-describe";

describe("describeRule", () => {
  it("ข้อความภาษาไทยของแต่ละประเภท", () => {
    expect(
      describeRule({
        type: "EMA_CROSS",
        direction: "UP",
        params: { fast: 12, slow: 26 },
      }),
    ).toBe("EMA 12 ตัดขึ้น EMA 26");
    expect(
      describeRule({
        type: "EMA_CROSS",
        direction: "DOWN",
        params: { fast: 1, slow: 200 },
      }),
    ).toBe("ราคาปิดตัดลง EMA 200");
    expect(
      describeRule({
        type: "RSI_LEVEL",
        direction: "UP",
        params: { period: 14, level: 70 },
      }),
    ).toBe("RSI 14 ขึ้นเหนือระดับ 70");
    expect(
      describeRule({
        type: "MACD_CROSS",
        direction: "BOTH",
        params: { fast: 12, slow: 26, signal: 9, mode: "ZERO" },
      }),
    ).toBe("MACD(12,26,9) ตัดขึ้น/ลง เส้นศูนย์");
  });
});
