import type { RuleState } from "./price-rule";

export interface EditableRule {
  type: string;
  direction: string;
  params: unknown;
  enabled: boolean;
  cooldownMinutes: number | null;
}
export type RuleEditPlan =
  | { resetState: true }
  | { resetState: false; cooldownUntil?: Date | null };

export function stableStringify(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(stableStringify).join(",")}]`;
  if (v && typeof v === "object") {
    const o = v as Record<string, unknown>;
    return `{${Object.keys(o)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${stableStringify(o[k])}`)
      .join(",")}}`;
  }
  return JSON.stringify(v);
}

/**
 * เปลี่ยนเงื่อนไข (type/ทิศ/params) หรือเปิด-ปิดกฎ → รีเซ็ตสถานะเป็น UNKNOWN เพื่อไม่ให้เตือนทันที
 * เปลี่ยนแค่ช่วงพัก → คำนวณ cooldownUntil ใหม่จากเวลาที่เตือนล่าสุด
 */
export function planRuleUpdate(
  before: EditableRule & { lastTriggeredAt: Date | null },
  after: EditableRule,
  defaultCooldown: number,
): RuleEditPlan {
  const signalChanged =
    before.type !== after.type ||
    before.direction !== after.direction ||
    before.enabled !== after.enabled ||
    stableStringify(before.params) !== stableStringify(after.params);
  if (signalChanged) return { resetState: true };

  const oldEff = before.cooldownMinutes ?? defaultCooldown;
  const newEff = after.cooldownMinutes ?? defaultCooldown;
  if (oldEff === newEff || !before.lastTriggeredAt)
    return { resetState: false };
  return {
    resetState: false,
    cooldownUntil:
      newEff > 0
        ? new Date(before.lastTriggeredAt.getTime() + newEff * 60_000)
        : null,
  };
}

export function rulePatchFields(plan: RuleEditPlan): {
  state?: RuleState;
  lastPrice?: null;
  lastBarDate?: null;
  cooldownUntil?: Date | null;
} {
  if (plan.resetState)
    return {
      state: "UNKNOWN",
      lastPrice: null,
      lastBarDate: null,
      cooldownUntil: null,
    };
  return plan.cooldownUntil === undefined
    ? {}
    : { cooldownUntil: plan.cooldownUntil };
}
