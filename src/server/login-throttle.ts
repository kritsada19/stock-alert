import { createHmac } from "node:crypto";
import { prisma } from "@/lib/db";
import { isLoginBlocked, LOGIN_LIMITS } from "@/core/login-throttle";

// ฟังก์ชันสำหรับสร้าง hash ของ IP address ของผู้ใช้
export function clientIpHash(req: Request | undefined, secret: string): string {
  const fwd = req?.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = fwd || req?.headers.get("x-real-ip") || "unknown";
  return createHmac("sha256", secret).update(ip).digest("hex").slice(0, 32);
}

// ฟังก์ชันสำหรับตรวจสอบว่าผู้ใช้สามารถล็อกอินได้หรือไม่
export async function isLoginAllowed(
  ipHash: string,
  now = new Date(),
): Promise<boolean> {
  const since = new Date(now.getTime() - LOGIN_LIMITS.windowMs);
  const lastOk = await prisma.loginAttempt.findFirst({
    where: { ipHash, success: true, createdAt: { gte: since } },
    orderBy: { createdAt: "desc" },
  });
  const [ipFailures, globalFailures] = await Promise.all([
    prisma.loginAttempt.count({
      where: {
        ipHash,
        success: false,
        createdAt: { gt: lastOk?.createdAt ?? since },
      },
    }),
    prisma.loginAttempt.count({
      where: { success: false, createdAt: { gte: since } },
    }),
  ]);
  return !isLoginBlocked({ ipFailures, globalFailures });
}

// ฟังก์ชันสำหรับบันทึกผลการล็อกอินของผู้ใช้
export async function recordLoginAttempt(ipHash: string, success: boolean) {
  await prisma.loginAttempt.create({ data: { ipHash, success } });
}
