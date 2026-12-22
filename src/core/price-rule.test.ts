import { describe, it, expect } from "vitest";
import { evaluatePriceCross, type PriceRuleInput } from "./price-rule";

const now = new Date("2026-12-22T15:00:00Z");
const min = (m: number) => new Date(now.getTime() + m * 60_000);
const base: PriceRuleInput = { direction: "BOTH", target: 200, state: "BELOW", cooldownUntil: null, cooldownMinutes: 240 };

describe("evaluatePriceCross", () => {
  it("กฎใหม่ (UNKNOWN) ไม่เตือน แม้ราคาเลยเป้าไปแล้ว", () => {
    expect(evaluatePriceCross({ ...base, state: "UNKNOWN" }, 210, now))
      .toMatchObject({ nextState: "ABOVE", crossed: null, trigger: false });
  });

  it("ข้ามขึ้น → เตือนและตั้งช่วงพัก", () => {
    expect(evaluatePriceCross(base, 201, now))
      .toMatchObject({ nextState: "ABOVE", crossed: "UP", trigger: true, nextCooldownUntil: min(240) });
  });

  it("แตะเป้าพอดีนับว่าข้าม", () => {
    expect(evaluatePriceCross(base, 200, now)).toMatchObject({ nextState: "ABOVE", trigger: true });
  });

  it("ยังอยู่ฝั่งเดิม ไม่เตือนซ้ำ", () => {
    expect(evaluatePriceCross({ ...base, state: "ABOVE" }, 205, now).trigger).toBe(false);
  });

  it("ทิศไม่ตรงกับกฎ: อัปเดตสถานะแต่ไม่เตือน", () => {
    expect(evaluatePriceCross({ ...base, direction: "DOWN" }, 210, now))
      .toMatchObject({ nextState: "ABOVE", trigger: false, suppressedByCooldown: false });
  });

  it("ข้ามลงสำหรับกฎ DOWN", () => {
    expect(evaluatePriceCross({ ...base, direction: "DOWN", state: "ABOVE" }, 195, now))
      .toMatchObject({ crossed: "DOWN", trigger: true });
  });

  it("ข้ามระหว่างช่วงพัก: ไม่ส่ง แต่สถานะเปลี่ยน", () => {
    expect(evaluatePriceCross({ ...base, cooldownUntil: min(60) }, 205, now))
      .toMatchObject({ nextState: "ABOVE", trigger: false, suppressedByCooldown: true, nextCooldownUntil: min(60) });
  });

  it("พ้นช่วงพักแต่ราคายังเลยเป้า: ไม่เตือน ต้องข้ามใหม่", () => {
    expect(evaluatePriceCross({ ...base, state: "ABOVE", cooldownUntil: min(-1) }, 210, now).trigger).toBe(false);
  });

  it("พ้นช่วงพักแล้วข้ามใหม่: เตือน", () => {
    expect(evaluatePriceCross({ ...base, cooldownUntil: min(-1) }, 201, now).trigger).toBe(true);
  });

  it("cooldown 0 คือไม่พัก", () => {
    expect(evaluatePriceCross({ ...base, cooldownMinutes: 0 }, 201, now).nextCooldownUntil).toBeNull();
  });

  it("ราคาไม่ถูกต้องให้ throw", () => {
    expect(() => evaluatePriceCross(base, 0, now)).toThrow();
    expect(() => evaluatePriceCross(base, Number.NaN, now)).toThrow();
  });
});