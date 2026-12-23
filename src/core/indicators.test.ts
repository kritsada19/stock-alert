import { describe, it, expect } from "vitest";
import { ema, macd, rma, rsi, type Series } from "./indicators";

function expectSeries(actual: Series, expected: Series, digits = 6) {
  expect(actual).toHaveLength(expected.length);
  actual.forEach((v, i) => {
    if (expected[i] === null) expect(v, `index ${i}`).toBeNull();
    else expect(v, `index ${i}`).toBeCloseTo(expected[i] as number, digits);
  });
}

describe("ema", () => {
  it("ใช้ SMA เป็นค่าเริ่มต้น แล้วถ่วงด้วย 2/(n+1)", () => {
    expectSeries(ema([1, 2, 3, 4, 5, 6], 3), [null, null, 2, 3, 4, 5]);
  });
  it("period 1 = ค่าเดิม", () => {
    expectSeries(ema([5, 7, 6], 1), [5, 7, 6]);
  });
  it("ข้าม null ช่วงต้นได้", () => {
    expectSeries(ema([null, null, 1, 2, 3], 2), [null, null, null, 1.5, 2.5]);
  });
  it("null คั่นกลางหรือ period ผิดให้ throw", () => {
    expect(() => ema([1, null, 2], 2)).toThrow();
    expect(() => ema([1, 2], 0)).toThrow();
  });
});

describe("rma", () => {
  it("ถ่วงด้วย 1/n", () => {
    expectSeries(rma([1, 2, 3, 4], 2), [null, 1.5, 2.25, 3.125]);
  });
});

describe("rsi (Wilder)", () => {
  it("กรณีคำนวณมือ period 2", () => {
    expectSeries(rsi([10, 11, 12, 11, 10, 13], 2), [
      null,
      null,
      100,
      50,
      25,
      81.25,
    ]);
  });

  it("ชุดตัวอย่างคลาสสิก 14 คาบ (ค่าคาดหวังคำนวณมือแบบไม่ปัดเศษระหว่างทาง)", () => {
    const closes = [
      44.34, 44.09, 44.15, 43.61, 44.33, 44.83, 45.1, 45.42, 45.84, 46.08,
      45.89, 46.03, 45.61, 46.28, 46.28, 46.0,
    ];
    const r = rsi(closes, 14);
    expect(r[13]).toBeNull();
    expect(r[14]).toBeCloseTo(70.4641, 3); // avgGain 3.34/14, avgLoss 1.40/14
    expect(r[15]).toBeCloseTo(66.2496, 3);
  });

  it("ขึ้นอย่างเดียว = 100", () => {
    expect(rsi([1, 2, 3, 4, 5], 3).at(-1)).toBe(100);
  });
});

describe("macd", () => {
  it("กรณีคำนวณมือ (2,3,2)", () => {
    const m = macd([1, 2, 3, 4, 5, 6], 2, 3, 2);
    expectSeries(m.macd, [null, null, 0.5, 0.5, 0.5, 0.5]);
    expectSeries(m.signal, [null, null, null, 0.5, 0.5, 0.5]);
    expectSeries(m.histogram, [null, null, null, 0, 0, 0]);
  });

  it("เส้น MACD = EMA fast − EMA slow", () => {
    const closes = [
      10, 10.5, 10.2, 11, 11.4, 11.1, 12, 11.7, 12.3, 12.9, 12.4, 13.1,
    ];
    const m = macd(closes, 3, 5, 3);
    const f = ema(closes, 3);
    const s = ema(closes, 5);
    m.macd.forEach((v, i) => {
      if (v !== null) expect(v).toBeCloseTo(f[i]! - s[i]!, 10);
    });
  });
});
