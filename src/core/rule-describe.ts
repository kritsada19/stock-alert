import { PriceCrossParams } from "./rule-params";
import { fmtPrice } from "./format";
import type { Direction } from "./price-rule";

const DIR_TH: Record<Direction, string> = {
  UP: "ข้ามขึ้น",
  DOWN: "หลุดลง",
  BOTH: "ข้ามขึ้น/ลง",
};

// ฟังก์ชันสำหรับอธิบายเงื่อนไขของกฎเป็นข้อความภาษาไทย
export function describeRule(r: {
  type: string;
  direction: Direction;
  params: unknown;
}): string {
  if (r.type === "PRICE_CROSS") {
    const p = PriceCrossParams.safeParse(r.params);
    return p.success
      ? `ราคา${DIR_TH[r.direction]} ${fmtPrice(p.data.target)}`
      : "params ไม่ถูกต้อง";
  }
  return r.type;
}
