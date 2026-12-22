"use server";

import { AuthError, CredentialsSignin } from "next-auth";
import { signIn } from "@/auth";

export async function loginAction(
  _prev: string | null,
  fd: FormData,
): Promise<string | null> {
  try {
    await signIn("credentials", {
      username: String(fd.get("username") ?? ""),
      password: String(fd.get("password") ?? ""),
      redirectTo: "/",
    });
    return null;
  } catch (e) {
    if (e instanceof CredentialsSignin && e.code === "rate_limited")
      return "ลองผิดหลายครั้งเกินไป รอ 15 นาทีแล้วลองใหม่";
    if (e instanceof AuthError) return "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง";
    throw e; // ต้องโยน redirect ของ Next.js ต่อ
  }
}
