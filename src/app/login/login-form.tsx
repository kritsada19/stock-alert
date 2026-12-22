"use client";

import { useActionState } from "react";
import { loginAction } from "./actions";
import { btnPrimary, input } from "@/components/ui";

export function LoginForm() {
    const [error, action, pending] = useActionState(loginAction, null);
    return (
        <form action={action} className="w-80 space-y-3 rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
            <h1 className="text-lg font-semibold">เข้าสู่ระบบ</h1>
            <input name="username" autoComplete="username" required placeholder="ชื่อผู้ใช้" className={`${input} w-full`} />
            <input name="password" type="password" autoComplete="current-password" required placeholder="รหัสผ่าน" className={`${input} w-full`} />
            {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
            <button disabled={pending} className={`${btnPrimary} w-full`}>{pending ? "กำลังตรวจสอบ..." : "เข้าสู่ระบบ"}</button>
        </form>
    );
}