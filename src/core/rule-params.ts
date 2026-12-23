import { z } from "zod";

export const DirectionSchema = z.enum(["UP", "DOWN", "BOTH"]);
export const PriceCrossParams = z.object({
  target: z.number().finite().positive(),
});
export type PriceCrossParams = z.infer<typeof PriceCrossParams>;

export const SymbolSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z][A-Z0-9.\-]{0,9}$/, "สัญลักษณ์ไม่ถูกต้อง (เช่น AAPL, BRK.B)");

const intIn = (min: number, max: number, label: string) => {
  const msg = `${label} ต้องเป็นจำนวนเต็ม ${min}–${max}`;
  return z.coerce
    .number({ invalid_type_error: msg })
    .int(msg)
    .min(min, msg)
    .max(max, msg);
};

const emaShape = {
  fast: intIn(1, 400, "EMA เร็ว"),
  slow: intIn(2, 400, "EMA ช้า"),
};
const rsiShape = {
  period: intIn(2, 100, "คาบ RSI"),
  level: z.coerce
    .number({ invalid_type_error: "ระดับ RSI ต้องเป็นตัวเลข" })
    .gt(0, "ระดับ RSI ต้องอยู่ระหว่าง 0–100")
    .lt(100, "ระดับ RSI ต้องอยู่ระหว่าง 0–100"),
};
const macdShape = {
  fast: intIn(1, 100, "MACD fast"),
  slow: intIn(2, 200, "MACD slow"),
  signal: intIn(1, 100, "MACD signal"),
  mode: z.enum(["SIGNAL", "ZERO"], {
    errorMap: () => ({ message: "เลือกโหมด MACD" }),
  }),
};
const FAST_LT_SLOW = { message: "ค่า fast ต้องน้อยกว่า slow", path: ["fast"] };
const fastLtSlow = (p: { fast: number; slow: number }) => p.fast < p.slow;

export const EmaCrossParams = z
  .object(emaShape)
  .refine(fastLtSlow, FAST_LT_SLOW);
export const RsiLevelParams = z.object(rsiShape);
export const MacdCrossParams = z
  .object(macdShape)
  .refine(fastLtSlow, FAST_LT_SLOW);

export type IndicatorParams =
  | { type: "EMA_CROSS"; params: z.infer<typeof EmaCrossParams> }
  | { type: "RSI_LEVEL"; params: z.infer<typeof RsiLevelParams> }
  | { type: "MACD_CROSS"; params: z.infer<typeof MacdCrossParams> };
export type IndicatorType = IndicatorParams["type"];
export const INDICATOR_TYPES: IndicatorType[] = [
  "EMA_CROSS",
  "RSI_LEVEL",
  "MACD_CROSS",
];

export function parseIndicatorParams(
  type: string,
  raw: unknown,
): IndicatorParams | null {
  switch (type) {
    case "EMA_CROSS": {
      const p = EmaCrossParams.safeParse(raw);
      return p.success ? { type: "EMA_CROSS", params: p.data } : null;
    }
    case "RSI_LEVEL": {
      const p = RsiLevelParams.safeParse(raw);
      return p.success ? { type: "RSI_LEVEL", params: p.data } : null;
    }
    case "MACD_CROSS": {
      const p = MacdCrossParams.safeParse(raw);
      return p.success ? { type: "MACD_CROSS", params: p.data } : null;
    }
    default:
      return null;
  }
}

// ---------- ฟอร์ม ----------
const OptionalMinutes = z
  .string()
  .trim()
  .transform((s, ctx) => {
    if (s === "") return null;
    const n = Number(s);
    if (!Number.isInteger(n) || n < 0 || n > 10_080) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "พักเตือนต้องเป็นจำนวนเต็ม 0–10080 นาที (ว่าง = ค่าเริ่มต้น)",
      });
      return z.NEVER;
    }
    return n;
  });
const OptionalNote = z
  .string()
  .trim()
  .max(200, "โน้ตยาวเกิน 200 ตัวอักษร")
  .transform((s) => s || null);
const common = { direction: DirectionSchema, note: OptionalNote.default("") };

export const PriceRuleForm = z.object({
  type: z.literal("PRICE_CROSS"),
  ...common,
  target: z.coerce
    .number({ invalid_type_error: "ราคาเป้าต้องเป็นตัวเลข" })
    .finite("ราคาเป้าต้องเป็นตัวเลข")
    .positive("ราคาเป้าต้องมากกว่า 0"),
  cooldownMinutes: OptionalMinutes.default(""),
});
const EmaRuleForm = z.object({
  type: z.literal("EMA_CROSS"),
  ...common,
  ...emaShape,
});
const RsiRuleForm = z.object({
  type: z.literal("RSI_LEVEL"),
  ...common,
  ...rsiShape,
});
const MacdRuleForm = z.object({
  type: z.literal("MACD_CROSS"),
  ...common,
  ...macdShape,
});

export const RuleForm = z
  .discriminatedUnion("type", [
    PriceRuleForm,
    EmaRuleForm,
    RsiRuleForm,
    MacdRuleForm,
  ])
  .superRefine((v, ctx) => {
    if (
      (v.type === "EMA_CROSS" || v.type === "MACD_CROSS") &&
      v.fast >= v.slow
    ) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, ...FAST_LT_SLOW });
    }
  });
export type RuleFormData = z.infer<typeof RuleForm>;

export interface RuleData {
  type: "PRICE_CROSS" | IndicatorType;
  direction: "UP" | "DOWN" | "BOTH";
  params: Record<string, number | string>;
  cooldownMinutes: number | null;
  note: string | null;
}

export function toRuleData(f: RuleFormData): RuleData {
  const base = { type: f.type, direction: f.direction, note: f.note };
  switch (f.type) {
    case "PRICE_CROSS":
      return {
        ...base,
        params: { target: f.target },
        cooldownMinutes: f.cooldownMinutes,
      };
    case "EMA_CROSS":
      return {
        ...base,
        params: { fast: f.fast, slow: f.slow },
        cooldownMinutes: null,
      };
    case "RSI_LEVEL":
      return {
        ...base,
        params: { period: f.period, level: f.level },
        cooldownMinutes: null,
      };
    case "MACD_CROSS":
      return {
        ...base,
        params: { fast: f.fast, slow: f.slow, signal: f.signal, mode: f.mode },
        cooldownMinutes: null,
      };
  }
}
