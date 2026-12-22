import { defaultSleep } from "./retry";

export interface RateLimit { max: number; windowMs: number }
export interface Clock { now: () => number; sleep: (ms: number) => Promise<void> }

/** sliding-window limiter ที่รองรับหลายหน้าต่างเวลา และเรียกซ้อนกันได้อย่างปลอดภัย */
export function createRateLimiter(limits: RateLimit[], clock: Clock = { now: () => Date.now(), sleep: defaultSleep }) {
  const stamps: number[] = [];
  const longest = Math.max(...limits.map((l) => l.windowMs));
  let chain: Promise<void> = Promise.resolve();

  async function acquireInner(): Promise<void> {
    for (;;) {
      const t = clock.now();
      while (stamps.length && stamps[0] <= t - longest) stamps.shift();
      let wait = 0;
      for (const l of limits) {
        const inWin = stamps.filter((s) => s > t - l.windowMs);
        if (inWin.length >= l.max) wait = Math.max(wait, inWin[inWin.length - l.max] + l.windowMs - t);
      }
      if (wait <= 0) {
        stamps.push(t);
        return;
      }
      await clock.sleep(wait);
    }
  }

  return { acquire: () => (chain = chain.then(acquireInner)) };
}