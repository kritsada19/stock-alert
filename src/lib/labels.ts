import type { DeliveryStatus, RuleState, RuleType } from "@prisma/client";
import type { Tone } from "@/components/ui";

export const RULE_TYPE_LABEL: Record<RuleType, string> = {
  PRICE_CROSS: "ราคาเป้า",
  EMA_CROSS: "EMA cross",
  RSI_LEVEL: "RSI",
  MACD_CROSS: "MACD",
};
export const RULE_STATE_LABEL: Record<RuleState, string> = {
  UNKNOWN: "รอเช็กครั้งแรก",
  ABOVE: "อยู่เหนือเป้า",
  BELOW: "อยู่ต่ำกว่าเป้า",
};
export const DELIVERY: Record<DeliveryStatus, { label: string; tone: Tone }> = {
  SENT: { label: "ส่งแล้ว", tone: "green" },
  PENDING: { label: "รอส่ง", tone: "amber" },
  FAILED: { label: "ส่งไม่สำเร็จ", tone: "red" },
};
