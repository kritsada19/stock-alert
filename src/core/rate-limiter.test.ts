import { describe, it, expect } from "vitest";
import { createRateLimiter } from "./rate-limiter";

function fakeClock() {
  const c = { t: 0, sleeps: [] as number[] };
  return {
    c,
    clock: { now: () => c.t, sleep: async (ms: number) => { c.sleeps.push(ms); c.t += ms; } },
  };
}

describe("createRateLimiter", () => {
  it("รอเมื่อเกินโควตาในหน้าต่างเวลา", async () => {
    const { c, clock } = fakeClock();
    const rl = createRateLimiter([{ max: 2, windowMs: 1000 }], clock);
    await rl.acquire(); await rl.acquire(); await rl.acquire();
    expect(c.sleeps).toEqual([1000]);
  });

  it("ใช้ข้อจำกัดที่เข้มที่สุดเมื่อมีหลายหน้าต่าง", async () => {
    const { c, clock } = fakeClock();
    const rl = createRateLimiter([{ max: 3, windowMs: 60_000 }, { max: 1, windowMs: 1000 }], clock);
    for (let i = 0; i < 4; i++) await rl.acquire();
    expect(c.sleeps).toEqual([1000, 1000, 58_000]);
    expect(c.t).toBe(60_000);
  });
});