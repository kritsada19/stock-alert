export type RuleState = "UNKNOWN" | "ABOVE" | "BELOW";
export type Direction = "UP" | "DOWN" | "BOTH";

export interface PriceRuleInput {
  direction: Direction;
  target: number;
  state: RuleState;
  cooldownUntil: Date | null;
  cooldownMinutes: number;
}

export interface PriceRuleResult {
  nextState: RuleState;
  crossed: "UP" | "DOWN" | null;
  trigger: boolean;
  suppressedByCooldown: boolean;
  nextCooldownUntil: Date | null;
}

/** ราคาเท่ากับเป้าพอดีนับว่าข้ามตามทิศที่ราคากำลังไป */
export function nextPriceState(prev: RuleState, price: number, target: number): RuleState {
  if (price > target) return "ABOVE";
  if (price < target) return "BELOW";
  if (prev === "BELOW") return "ABOVE";
  if (prev === "ABOVE") return "BELOW";
  return "UNKNOWN";
}

export function evaluatePriceCross(rule: PriceRuleInput, price: number, now: Date): PriceRuleResult {
  if (!Number.isFinite(price) || price <= 0) throw new Error(`ราคาไม่ถูกต้อง: ${price}`);

  const nextState = nextPriceState(rule.state, price, rule.target);
  // สถานะ UNKNOWN (กฎใหม่หรือเพิ่งแก้) ไม่ถือว่าข้าม จึงไม่เตือนแม้ราคาเลยเป้าไปแล้ว
  const crossed =
    rule.state !== "UNKNOWN" && nextState !== "UNKNOWN" && nextState !== rule.state
      ? nextState === "ABOVE" ? "UP" : "DOWN"
      : null;

  const wanted = crossed !== null && (rule.direction === "BOTH" || rule.direction === crossed);
  const inCooldown = rule.cooldownUntil !== null && now < rule.cooldownUntil;
  const trigger = wanted && !inCooldown;

  return {
    nextState, // อัปเดตสถานะเสมอ แม้อยู่ในช่วงพัก เมื่อพ้นช่วงพักจึงต้องข้ามใหม่จริงถึงจะเตือน
    crossed,
    trigger,
    suppressedByCooldown: wanted && inCooldown,
    nextCooldownUntil:
      trigger && rule.cooldownMinutes > 0
        ? new Date(now.getTime() + rule.cooldownMinutes * 60_000)
        : rule.cooldownUntil,
  };
}