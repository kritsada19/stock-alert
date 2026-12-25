import type { DeliveryStatus, RuleState, RuleType } from "@prisma/client";
import type { Tone } from "@/components/ui";
import type { NewsStatus } from "@prisma/client";

export const RULE_TYPE_LABEL: Record<RuleType, string> = {
  PRICE_CROSS: "ราคาเป้า",
  EMA_CROSS: "EMA cross",
  RSI_LEVEL: "RSI",
  MACD_CROSS: "MACD",
};

const STATE_TEXT: Record<RuleType, { ABOVE: string; BELOW: string }> = {
  PRICE_CROSS: { ABOVE: "อยู่เหนือเป้า", BELOW: "อยู่ต่ำกว่าเป้า" },
  EMA_CROSS: {
    ABOVE: "เส้นเร็วอยู่เหนือเส้นช้า",
    BELOW: "เส้นเร็วอยู่ใต้เส้นช้า",
  },
  RSI_LEVEL: { ABOVE: "RSI อยู่เหนือระดับ", BELOW: "RSI อยู่ใต้ระดับ" },
  MACD_CROSS: {
    ABOVE: "MACD อยู่เหนือเส้นอ้างอิง",
    BELOW: "MACD อยู่ใต้เส้นอ้างอิง",
  },
};

export function stateLabel(type: RuleType, state: RuleState): string {
  if (state === "UNKNOWN")
    return type === "PRICE_CROSS" ? "รอเช็กครั้งแรก" : "รอประเมินแท่งแรก";
  return STATE_TEXT[type][state];
}

export const DELIVERY: Record<DeliveryStatus, { label: string; tone: Tone }> = {
  SENT: { label: "ส่งแล้ว", tone: "green" },
  PENDING: { label: "รอส่ง", tone: "amber" },
  FAILED: { label: "ส่งไม่สำเร็จ", tone: "red" },
};

export const NEWS_STATUS: Record<NewsStatus, { label: string; tone: Tone }> = {
  SENT: { label: "ส่งแล้ว", tone: "green" },
  PENDING: { label: "รอส่ง", tone: "amber" },
  FAILED: { label: "ส่งไม่สำเร็จ", tone: "red" },
  SKIPPED: { label: "ข้าม", tone: "slate" },
};
