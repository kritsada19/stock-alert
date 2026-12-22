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

export const PriceRuleForm = z.object({
  type: z.literal("PRICE_CROSS"),
  direction: DirectionSchema,
  target: z.coerce
    .number({ invalid_type_error: "ราคาเป้าต้องเป็นตัวเลข" })
    .finite("ราคาเป้าต้องเป็นตัวเลข")
    .positive("ราคาเป้าต้องมากกว่า 0"),
  cooldownMinutes: OptionalMinutes.default(""),
  note: OptionalNote.default(""),
});

/** เฟส 3 จะเพิ่ม EMA/RSI/MACD เข้ามาใน union นี้ */
export const RuleForm = z.discriminatedUnion("type", [PriceRuleForm]);
export type RuleFormData = z.infer<typeof RuleForm>;

export function toRuleData(f: RuleFormData) {
  switch (f.type) {
    case "PRICE_CROSS":
      return {
        type: f.type,
        direction: f.direction,
        params: { target: f.target },
        cooldownMinutes: f.cooldownMinutes,
        note: f.note,
      };
  }
}
