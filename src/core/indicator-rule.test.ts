import { describe, it, expect } from "vitest";
import { evaluateIndicatorRule, indicatorSeries } from "./indicator-rule";
import { addDaysIso } from "./market-calendar";

type Dir = "UP" | "DOWN" | "BOTH";
const D = (i: number) => addDaysIso("2026-12-01", i);
const bars = (closes: number[]) =>
  closes.map((close, i) => ({ date: D(i), close }));

// ราคาปิดเทียบกับ EMA3: diff = [n, n, 0, 0, 0, -0.5, -0.25, +1.375]
const EMA_CLOSES = [10, 10, 10, 10, 10, 9, 9, 12];
const emaRule = (direction: Dir, lastBarDate: string | null) => ({
  type: "EMA_CROSS" as const,
  params: { fast: 1, slow: 3 },
  direction,
  lastBarDate,
});

// RSI(2) = [n, n, 100, 50, 25, 81.25]
const RSI_CLOSES = [10, 11, 12, 11, 10, 13];
const rsiRule = (direction: Dir, lastBarDate: string | null) => ({
  type: "RSI_LEVEL" as const,
  params: { period: 2, level: 70 },
  direction,
  lastBarDate,
});

describe("evaluateIndicatorRule", () => {
  it("กฎใหม่: ตั้งจุดเริ่มต้น ไม่เตือน", () => {
    expect(
      evaluateIndicatorRule(emaRule("BOTH", null), bars(EMA_CLOSES)),
    ).toMatchObject({
      events: [],
      state: "ABOVE",
      lastBarDate: D(7),
      insufficient: false,
    });
  });

  it("ตัดขึ้นบนแท่งล่าสุด", () => {
    const r = evaluateIndicatorRule(emaRule("UP", D(6)), bars(EMA_CLOSES));
    expect(r.events).toHaveLength(1);
    expect(r.events[0]).toMatchObject({ date: D(7), crossed: "UP", close: 12 });
    expect(r.events[0].values.EMA3).toBeCloseTo(10.625, 6);
  });

  it("ทิศไม่ตรง: ไม่เตือน แต่ขยับ lastBarDate", () => {
    expect(
      evaluateIndicatorRule(emaRule("DOWN", D(6)), bars(EMA_CLOSES)),
    ).toMatchObject({ events: [], lastBarDate: D(7), state: "ABOVE" });
  });

  it("แท่งเดิมไม่เตือนซ้ำ", () => {
    expect(
      evaluateIndicatorRule(emaRule("UP", D(7)), bars(EMA_CLOSES)).events,
    ).toEqual([]);
  });

  it("ประเมินย้อนหลังหลายแท่ง และจำกัดจำนวน", () => {
    const all = evaluateIndicatorRule(emaRule("BOTH", D(2)), bars(EMA_CLOSES));
    expect(all.events.map((e) => e.date)).toEqual([D(7)]); // เปลี่ยนจาก UNKNOWN ไม่นับว่าเป็นการตัด
    const capped = evaluateIndicatorRule(
      emaRule("BOTH", D(2)),
      bars(EMA_CLOSES),
      2,
    );
    expect(capped.skippedBars).toBe(3);
    expect(capped.events.map((e) => e.date)).toEqual([D(7)]);
  });

  it("RSI ข้ามระดับทั้งสองทาง", () => {
    const r = evaluateIndicatorRule(rsiRule("BOTH", D(2)), bars(RSI_CLOSES));
    expect(r.events.map((e) => [e.date, e.crossed])).toEqual([
      [D(3), "DOWN"],
      [D(5), "UP"],
    ]);
    expect(r.events[1].values.RSI2).toBeCloseTo(81.25, 6);
  });

  it("RSI เฉพาะขาขึ้น", () => {
    const r = evaluateIndicatorRule(rsiRule("UP", D(2)), bars(RSI_CLOSES));
    expect(r.events.map((e) => e.date)).toEqual([D(5)]);
  });

  it("แท่งไม่พอ: ไม่ขยับ lastBarDate", () => {
    expect(
      evaluateIndicatorRule(emaRule("BOTH", null), bars([10, 11])),
    ).toMatchObject({ insufficient: true, lastBarDate: null, events: [] });
  });

  it("แท่งต้องเรียงจากเก่าไปใหม่", () => {
    expect(() =>
      evaluateIndicatorRule(emaRule("BOTH", null), bars(EMA_CLOSES).reverse()),
    ).toThrow();
  });
});

describe("indicatorSeries MACD", () => {
  it("SIGNAL ใช้ histogram, ZERO ใช้เส้น MACD", () => {
    const closes = [1, 2, 3, 4, 5, 6];
    const sig = indicatorSeries(
      {
        type: "MACD_CROSS",
        params: { fast: 2, slow: 3, signal: 2, mode: "SIGNAL" },
      },
      closes,
    );
    const zero = indicatorSeries(
      {
        type: "MACD_CROSS",
        params: { fast: 2, slow: 3, signal: 2, mode: "ZERO" },
      },
      closes,
    );
    expect(sig.diff).toEqual(sig.values.Hist);
    expect(zero.diff).toEqual(zero.values.MACD);
  });
});
