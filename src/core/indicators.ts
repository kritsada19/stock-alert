export type Series = (number | null)[];

function assertPeriod(period: number) {
  if (!Number.isInteger(period) || period < 1)
    throw new Error(`period ไม่ถูกต้อง: ${period}`);
}

/**
 * ค่าเฉลี่ยถ่วงแบบ exponential ที่ใช้ SMA ของ period ค่าแรกเป็นค่าเริ่มต้น (เหมือน ta.ema / ta.rma ของ TradingView)
 * ข้าม null ที่อยู่ช่วงต้นได้ (เช่น เส้น MACD) แต่ถ้ามี null คั่นกลางจะ throw
 */
function smoothed(values: Series, period: number, alpha: number): Series {
  assertPeriod(period);
  const out: Series = new Array(values.length).fill(null);
  let prev: number | null = null;
  let sum = 0;
  let count = 0;
  for (let i = 0; i < values.length; i++) {
    const v = values[i];
    if (v === null) {
      if (count > 0) throw new Error(`ข้อมูลขาดช่วงที่ index ${i}`);
      continue;
    }
    if (!Number.isFinite(v)) throw new Error(`ค่าไม่ถูกต้องที่ index ${i}`);
    count++;
    if (prev === null) {
      sum += v;
      if (count < period) continue;
      prev = sum / period;
    } else {
      prev = alpha * v + (1 - alpha) * prev;
    }
    out[i] = prev;
  }
  return out;
}

export const ema = (values: Series, period: number) =>
  smoothed(values, period, 2 / (period + 1));
export const rma = (values: Series, period: number) =>
  smoothed(values, period, 1 / period);

/** RSI แบบ Wilder (ตรงกับ ta.rsi) */
export function rsi(closes: number[], period: number): Series {
  const up: Series = closes.map((c, i) =>
    i === 0 ? null : Math.max(c - closes[i - 1], 0),
  );
  const down: Series = closes.map((c, i) =>
    i === 0 ? null : Math.max(closes[i - 1] - c, 0),
  );
  const u = rma(up, period);
  const d = rma(down, period);
  return closes.map((_, i) => {
    const a = u[i];
    const b = d[i];
    if (a === null || b === null) return null;
    if (b === 0) return 100;
    if (a === 0) return 0;
    return 100 - 100 / (1 + a / b);
  });
}

export function macd(
  closes: number[],
  fast: number,
  slow: number,
  signal: number,
) {
  const f = ema(closes, fast);
  const s = ema(closes, slow);
  const line: Series = closes.map((_, i) =>
    f[i] === null || s[i] === null ? null : f[i]! - s[i]!,
  );
  const sig = ema(line, signal);
  const histogram: Series = line.map((m, i) =>
    m === null || sig[i] === null ? null : m - sig[i]!,
  );
  return { macd: line, signal: sig, histogram };
}
