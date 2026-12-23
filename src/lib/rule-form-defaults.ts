import type { AlertRule } from "@prisma/client";
import type { RuleFormDefaults } from "@/components/rule-form";

export function ruleToFormDefaults(
  r: Pick<
    AlertRule,
    "type" | "direction" | "params" | "cooldownMinutes" | "note"
  >,
): RuleFormDefaults {
  const p =
    r.params && typeof r.params === "object" && !Array.isArray(r.params)
      ? (r.params as Record<string, unknown>)
      : {};
  const s = (k: string) => (p[k] == null ? undefined : String(p[k]));
  return {
    type: r.type,
    direction: r.direction,
    note: r.note ?? "",
    cooldownMinutes: r.cooldownMinutes?.toString() ?? "",
    target: s("target"),
    fast: s("fast"),
    slow: s("slow"),
    period: s("period"),
    level: s("level"),
    signal: s("signal"),
    mode: p.mode === "ZERO" ? "ZERO" : "SIGNAL",
  };
}
