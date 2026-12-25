import { z } from "zod";

function parseEnv<S extends z.ZodTypeAny>(schema: S): z.infer<S> {
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    const lines = parsed.error.issues
      .map((i) => `- ${i.path.join(".")}: ${i.message}`)
      .join("\n");
    throw new Error(`ตั้งค่า .env ไม่ครบหรือไม่ถูกต้อง:\n${lines}`);
  }
  return parsed.data;
}

const appSchema = z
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
    TWELVEDATA_API_KEY: z.string().default(""),
    TWELVEDATA_MAX_PER_MINUTE: z.coerce.number().int().min(1).max(8).default(8),
    TWELVEDATA_DAILY_BUDGET: z.coerce
      .number()
      .int()
      .min(1)
      .max(800)
      .default(700),
    BARS_BACKFILL: z.coerce.number().int().min(50).max(5000).default(1000),
    BARS_MAX_PER_RUN: z.coerce.number().int().min(1).max(50).default(8),
    BARS_READY_AFTER_CLOSE_MIN: z.coerce
      .number()
      .int()
      .min(0)
      .max(480)
      .default(60),
    NEWS_MAX_AGE_HOURS: z.coerce.number().int().min(1).max(168).default(24),
    NEWS_MAX_PER_RUN: z.coerce.number().int().min(1).max(50).default(20),
  })
  .superRefine((e, ctx) => {
    if (e.PRICE_PROVIDER === "finnhub" && !e.FINNHUB_API_KEY) {
      ctx.addIssue({
        code: "custom",
        path: ["FINNHUB_API_KEY"],
        message: "ต้องมีเมื่อ PRICE_PROVIDER=finnhub",
      });
    }
  });

const authSchema = z.object({
  AUTH_SECRET: z.string().min(32, "สร้างด้วย openssl rand -base64 32"),
  ADMIN_USERNAME: z.string().trim().min(1),
  ADMIN_PASSWORD_HASH: z
    .string()
    .regex(
      /^scrypt:\d+:\d+:\d+:[A-Za-z0-9_-]+:[A-Za-z0-9_-]+$/,
      "สร้างด้วย npm run auth:hash",
    ),
});

export type Env = z.infer<typeof appSchema>;
export type AuthEnv = z.infer<typeof authSchema>;
let app: Env | undefined;
let authEnv: AuthEnv | undefined;

/** ตรวจแบบ lazy เพื่อให้ next build ผ่านได้แม้ยังไม่ได้ตั้ง env */
export const getEnv = (): Env => (app ??= parseEnv(appSchema));
export const getAuthEnv = (): AuthEnv => (authEnv ??= parseEnv(authSchema));
