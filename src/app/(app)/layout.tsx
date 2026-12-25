import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { io } from "next/cache";
import { signOut } from "@/auth";
import { requireUser } from "@/server/auth-guard";

export const instant = false;

async function logout() {
    "use server";
    await signOut({ redirectTo: "/login" });
}

async function UserMenu() {
    await io(); // ต้องมาก่อน requireUser()
    const user = await requireUser();
    return (
        <form action={logout} className="ml-auto">
            <button className="text-slate-500 hover:text-slate-900">ออกจากระบบ ({user.name})</button>
        </form>
    );
}

export default function AppLayout({ children }: { children: ReactNode }) {
    return (
        <>
            <header className="border-b border-slate-200 bg-white">
                <nav className="mx-auto flex max-w-5xl flex-wrap items-center gap-4 px-4 py-3 text-sm">
                    <span className="font-semibold">Stock Alert</span>
                    <Link href="/" className="hover:text-blue-700">ภาพรวม</Link>
                    <Link href="/tickers" className="hover:text-blue-700">หุ้นและกฎ</Link>
                    <Link href="/history" className="hover:text-blue-700">ประวัติ</Link>
                    <Link href="/news" className="hover:text-blue-700">ข่าว</Link>
                    <Suspense fallback={<span className="ml-auto text-slate-400">...</span>}>
                        <UserMenu />
                    </Suspense>
                </nav>
            </header>
            <main className="mx-auto max-w-5xl space-y-6 px-4 py-6">{children}</main>
        </>
    );
}