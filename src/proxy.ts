import NextAuth from "next-auth";
import { authConfig } from "./auth.config";

export default NextAuth(authConfig).auth;

// ฟังก์ชันสำหรับตั้งค่า middleware ของ Next.js
export const config = {
  // /api/jobs มีการตรวจสิทธิ์ของตัวเอง (QStash signature / JOB_SECRET)
  matcher: ["/((?!api/auth|api/jobs|_next/static|_next/image|favicon.ico).*)"],
};
