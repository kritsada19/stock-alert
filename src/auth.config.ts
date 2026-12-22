import type { NextAuthConfig } from "next-auth";

// ฟังก์ชันสำหรับตั้งค่า NextAuth
export const authConfig = {
  pages: { signIn: "/login" },
  session: { strategy: "jwt", maxAge: 7 * 24 * 60 * 60 },
  trustHost: true,
  providers: [],
  callbacks: {
    authorized({ auth, request }) {
      const loggedIn = !!auth?.user;
      if (request.nextUrl.pathname.startsWith("/login")) {
        return loggedIn
          ? Response.redirect(new URL("/", request.nextUrl))
          : true;
      }
      return loggedIn; // false = redirect ไป /login
    },
  },
} satisfies NextAuthConfig;
