import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { z } from "zod";
import { authConfig } from "@/auth.config";
import { getAuthEnv } from "@/lib/env";
import { safeEqualString, verifyPassword } from "@/core/password";
import {
  clientIpHash,
  isLoginAllowed,
  recordLoginAttempt,
} from "@/server/login-throttle";

class RateLimitedError extends CredentialsSignin {
  code = "rate_limited";
}

const LoginInput = z.object({
  username: z.string().max(100),
  password: z.string().max(200),
});

// ฟังก์ชันสำหรับตั้งค่า NextAuth และสร้าง handlers สำหรับ API routes
export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: {
        username: { label: "Username" },
        password: { label: "Password", type: "password" },
      },
      async authorize(raw, request) {
        const env = getAuthEnv();
        const ipHash = clientIpHash(request, env.AUTH_SECRET);
        if (!(await isLoginAllowed(ipHash))) throw new RateLimitedError();

        const input = LoginInput.safeParse(raw);
        const username = input.success ? input.data.username : "";
        const password = input.success ? input.data.password : "";
        // ตรวจรหัสผ่านทุกครั้งแม้ชื่อผิด เพื่อให้เวลาตอบใกล้เคียงกัน
        const userOk = safeEqualString(username, env.ADMIN_USERNAME);
        const passOk = await verifyPassword(password, env.ADMIN_PASSWORD_HASH);
        const ok = userOk && passOk;

        await recordLoginAttempt(ipHash, ok);
        return ok ? { id: "admin", name: env.ADMIN_USERNAME } : null;
      },
    }),
  ],
});
