import { ema, macd, rsi, type Series } from "./indicators";
import { nextPriceState, type Direction, type RuleState } from "./price-rule";
import type { IndicatorParams } from "./rule-params";

export interface BarLite {
  date: string;
  close: number;
}
export interface IndicatorEvent {
  date: string;
  crossed: "UP" | "DOWN";
  close: number;
  values: Record<string, number>;
}
export interface IndicatorEval {
  events: IndicatorEvent[];
  state: RuleState; // ความสัมพันธ์ ณ แท่งล่าสุด
  lastBarDate: string | null; // แท่งล่าสุดที่ประเมินแล้ว
  skippedBars: number; // แท่งเก่าที่ข้ามไปเพราะเกิน maxCatchUp
  insufficient: boolean; // แท่งไม่พอคำนวณ
}
export type IndicatorRuleInput = IndicatorParams & {
  direction: Direction;
  lastBarDate: string | null;
};

const zipDiff = (a: Series, b: Series): Series =>
  a.map((v, i) => (v === null || b[i] === null ? null : v - (b[i] as number)));

/** diff > 0 = ABOVE, < 0 = BELOW การตัดคือการที่เครื่องหมายของ diff เปลี่ยน */
export function indicatorSeries(
  ip: IndicatorParams,
  closes: number[],
): { diff: Series; values: Record<string, Series> } {
  switch (ip.type) {
    case "EMA_CROSS": {
      const { fast, slow } = ip.params;
      const f = ema(closes, fast);
      const s = ema(closes, slow);
      const values: Record<string, Series> =
        fast > 1
          ? { [`EMA${fast}`]: f, [`EMA${slow}`]: s }
          : { [`EMA${slow}`]: s };
      return { values, diff: zipDiff(f, s) };
    }
    case "RSI_LEVEL": {
      const { period, level } = ip.params;
      const r = rsi(closes, period);
      return {
        values: { [`RSI${period}`]: r },
        diff: r.map((v) => (v === null ? null : v - level)),
      };
    }
    case "MACD_CROSS": {
      const { fast, slow, signal, mode } = ip.params;
      const m = macd(closes, fast, slow, signal);
      return {
        values: { MACD: m.macd, Signal: m.signal, Hist: m.histogram },
        diff: mode === "SIGNAL" ? m.histogram : m.macd,
      };
    }
  }
}

/** จำนวนแท่งที่แนะนำเพื่อให้ค่าใกล้เคียง TradingView */
export function recommendedBars(ip: IndicatorParams): number {
  const p =
    ip.type === "RSI_LEVEL"
      ? ip.params.period
      : ip.type === "EMA_CROSS"
        ? ip.params.slow
        : ip.params.slow + ip.params.signal;
  return Math.max(250, p * 5);
}

export function evaluateIndicatorRule(
  input: IndicatorRuleInput,
  bars: BarLite[],
  maxCatchUp = 5,
): IndicatorEval {
  for (let i = 1; i < bars.length; i++) {
    if (bars[i].date <= bars[i - 1].date)
      throw new Error(`แท่งต้องเรียงจากเก่าไปใหม่และไม่ซ้ำ (${bars[i].date})`);
  }
  const insufficient: IndicatorEval = {
    events: [],
    state: "UNKNOWN",
    lastBarDate: input.lastBarDate,
    skippedBars: 0,
    insufficient: true,
  };
  const last = bars.length - 1;
  if (last < 1) return insufficient;

  const { diff, values } = indicatorSeries(
    input,
    bars.map((b) => b.close),
  );
  if (diff[last] === null || diff[last - 1] === null) return insufficient;

  const states: RuleState[] = [];
  let st: RuleState = "UNKNOWN";
  for (const d of diff) {
    st = d === null ? "UNKNOWN" : nextPriceState(st, d, 0); // แตะพอดีนับว่าข้าม เหมือนกฎราคา
    states.push(st);
  }
  const latestDate = bars[last].date;

  // กฎใหม่หรือเพิ่งแก้: ตั้งจุดเริ่มต้น ยังไม่เตือน
  if (input.lastBarDate === null) {
    return {
      events: [],
      state: states[last],
      lastBarDate: latestDate,
      skippedBars: 0,
      insufficient: false,
    };
  }

  const fresh: number[] = [];
  for (let i = 1; i <= last; i++)
    if (bars[i].date > input.lastBarDate) fresh.push(i);
  const evalIdx = fresh.slice(-Math.max(1, maxCatchUp));

  const events: IndicatorEvent[] = [];
  for (const i of evalIdx) {
    const prev = states[i - 1];
    const cur = states[i];
    if (prev === "UNKNOWN" || cur === "UNKNOWN" || prev === cur) continue;
    const crossed: "UP" | "DOWN" = cur === "ABOVE" ? "UP" : "DOWN";
    if (input.direction !== "BOTH" && input.direction !== crossed) continue;
    const v: Record<string, number> = {};
    for (const [k, s] of Object.entries(values)) {
      const x = s[i];
      if (x !== null) v[k] = x;
    }
    events.push({
      date: bars[i].date,
      crossed,
      close: bars[i].close,
      values: v,
    });
  }

  return {
    events,
    state: states[last],
    lastBarDate: fresh.length ? latestDate : input.lastBarDate,
    skippedBars: fresh.length - evalIdx.length,
    insufficient: false,
  };
}
