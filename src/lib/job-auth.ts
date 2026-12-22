import { timingSafeEqual } from "node:crypto";
import { Receiver } from "@upstash/qstash";
import { getEnv } from "./env";

function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** รับได้สองแบบ: ลายเซ็นจาก QStash หรือ Bearer JOB_SECRET (ใช้ตอนเรียกเอง) */
export async function authorizeJobRequest(req: Request, body: string): Promise<"secret" | "qstash" | null> {
  const env = getEnv();
  const auth = req.headers.get("authorization");
  if (auth && safeEqual(auth, `Bearer ${env.JOB_SECRET}`)) return "secret";

  const signature = req.headers.get("upstash-signature");
  if (signature && env.QSTASH_CURRENT_SIGNING_KEY && env.QSTASH_NEXT_SIGNING_KEY) {
    const receiver = new Receiver({
      currentSigningKey: env.QSTASH_CURRENT_SIGNING_KEY,
      nextSigningKey: env.QSTASH_NEXT_SIGNING_KEY,
    });
    try {
      if (await receiver.verify({ signature, body })) return "qstash";
    } catch {
      /* ลายเซ็นไม่ถูกต้อง */
    }
  }
  return null;
}