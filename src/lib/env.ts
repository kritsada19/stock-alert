import { z } from "zod";

const schema = z
  .object({
    DATABASE_URL: z.string().min(1),
    TELEGRAM_BOT_TOKEN: z.string().min(1),
    TELEGRAM_CHAT_ID: z.string().min(1),
    PRICE_PROVIDER: z.enum(["finnhub", "mock"]).default("finnhub"),
    FINNHUB_API_KEY: z.string().default(""),
    FINNHUB_MAX_PER_MINUTE: z.coerce.number().int().min(1).max(60).default(50),
    DEFAULT_COOLDOWN_MINUTES: z.coerce.number().int().min(0).default(240),
    JOB_SECRET: z.string().min(32, "ต้องยาวอย่างน้อย 32 ตัวอักษร"),
    QSTASH_CURRENT_SIGNING_KEY: z.string().default(""),
    QSTASH_NEXT_SIGNING_KEY: z.string().default(""),
  })
  .superRefine((e, ctx) => {
    if (e.PRICE_PROVIDER === "finnhub" && !e.FINNHUB_API_KEY) {
      ctx.addIssue({ code: "custom", path: ["FINNHUB_API_KEY"], message: "ต้องมีเมื่อ PRICE_PROVIDER=finnhub" });
    }
  });

export type Env = z.infer<typeof schema>;
let cached: Env | undefined;

/** ตรวจค่าแบบ lazy เพื่อให้ next build ผ่านได้แม้ยังไม่ได้ตั้ง env */
export function getEnv(): Env {
  if (cached) return cached;
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    const lines = parsed.error.issues.map((i) => `- ${i.path.join(".")}: ${i.message}`).join("\n");
    throw new Error(`ตั้งค่า .env ไม่ครบหรือไม่ถูกต้อง:\n${lines}`);
  }
  return (cached = parsed.data);
}