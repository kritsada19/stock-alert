import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";

export interface ScryptParams { N: number; r: number; p: number }
const DEFAULT_PARAMS: ScryptParams = { N: 2 ** 17, r: 8, p: 1 };
const KEYLEN = 32;

// ฟังก์ชันสำหรับ hash password ด้วย scrypt
function scryptAsync(pw: string, salt: Buffer, { N, r, p }: ScryptParams): Promise<Buffer> {
  return new Promise((resolve, reject) =>
    scrypt(pw.normalize("NFKC"), salt, KEYLEN, { N, r, p, maxmem: 256 * N * r }, (e, k) => (e ? reject(e) : resolve(k))),
  );
}

// ฟังก์ชันสำหรับ hash password ด้วย scrypt และ salt แบบสุ่ม
/** รูปแบบ: scrypt:N:r:p:salt:hash (base64url) */
export async function hashPassword(pw: string, params: ScryptParams = DEFAULT_PARAMS): Promise<string> {
  const salt = randomBytes(16);
  const key = await scryptAsync(pw, salt, params);
  return ["scrypt", params.N, params.r, params.p, salt.toString("base64url"), key.toString("base64url")].join(":");
}

// ฟังก์ชันสำหรับตรวจสอบ password กับ hash ที่เก็บไว้
export async function verifyPassword(pw: string, stored: string): Promise<boolean> {
  const parts = stored.split(":");
  if (parts.length !== 6 || parts[0] !== "scrypt") return false;
  const [N, r, p] = parts.slice(1, 4).map(Number);
  const validN = Number.isInteger(N) && N >= 2 && N <= 2 ** 20 && (N & (N - 1)) === 0;
  if (!validN || !Number.isInteger(r) || r < 1 || r > 32 || !Number.isInteger(p) || p < 1 || p > 16) return false;
  const salt = Buffer.from(parts[4], "base64url");
  const expected = Buffer.from(parts[5], "base64url");
  if (salt.length < 16 || expected.length !== KEYLEN) return false;
  try {
    return timingSafeEqual(await scryptAsync(pw, salt, { N, r, p }), expected);
  } catch {
    return false;
  }
}

export function safeEqualString(a: string, b: string): boolean {
  const h = (s: string) => createHash("sha256").update(s).digest();
  return timingSafeEqual(h(a), h(b));
}