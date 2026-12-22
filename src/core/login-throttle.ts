export interface LoginLimits {
  windowMs: number;
  maxPerIp: number;
  maxGlobal: number;
}
export const LOGIN_LIMITS: LoginLimits = {
  windowMs: 15 * 60_000,
  maxPerIp: 5,
  maxGlobal: 20,
};

// ฟังก์ชันสำหรับตรวจสอบว่าการล็อกอินถูกบล็อกหรือไม่
export function isLoginBlocked(
  c: { ipFailures: number; globalFailures: number },
  l: LoginLimits = LOGIN_LIMITS,
): boolean {
  return c.ipFailures >= l.maxPerIp || c.globalFailures >= l.maxGlobal;
}
