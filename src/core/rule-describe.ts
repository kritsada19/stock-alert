import { parseIndicatorParams, PriceCrossParams } from "./rule-params";
import { fmtPrice } from "./format";
import type { Direction } from "./price-rule";

const PRICE_DIR: Record<Direction, string> = {
  UP: "ข้ามขึ้น",
  DOWN: "หลุดลง",
  BOTH: "ข้ามขึ้น/ลง",
};
const CROSS_DIR: Record<Direction, string> = {
  UP: "ตัดขึ้น",
  DOWN: "ตัดลง",
  BOTH: "ตัดขึ้น/ลง",
};
const RSI_DIR: Record<Direction, string> = {
  UP: "ขึ้นเหนือ",
  DOWN: "ลงใต้",
  BOTH: "ข้าม",
};

export function describeRule(r: {
  type: string;
  direction: Direction;
  params: unknown;
}): string {
  if (r.type === "PRICE_CROSS") {
    const p = PriceCrossParams.safeParse(r.params);
    return p.success
      ? `ราคา${PRICE_DIR[r.direction]} ${fmtPrice(p.data.target)}`
      : "params ไม่ถูกต้อง";
  }
  const ip = parseIndicatorParams(r.type, r.params);
  if (!ip) return `${r.type}: params ไม่ถูกต้อง`;
  switch (ip.type) {
    case "EMA_CROSS": {
      const { fast, slow } = ip.params;
      return fast === 1
        ? `ราคาปิด${CROSS_DIR[r.direction]} EMA ${slow}`
        : `EMA ${fast} ${CROSS_DIR[r.direction]} EMA ${slow}`;
    }
    case "RSI_LEVEL":
      return `RSI ${ip.params.period} ${RSI_DIR[r.direction]}ระดับ ${ip.params.level}`;
    case "MACD_CROSS": {
      const { fast, slow, signal, mode } = ip.params;
      return `MACD(${fast},${slow},${signal}) ${CROSS_DIR[r.direction]} ${mode === "SIGNAL" ? "เส้น Signal" : "เส้นศูนย์"}`;
    }
  }
}
