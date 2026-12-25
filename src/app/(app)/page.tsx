import { Suspense } from "react";
import { io } from "next/cache";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { getSessionFromDb } from "@/jobs/calendar";
import { nyDateToDbDate, nyParts, type MarketSession } from "@/core/market-calendar";
import { pricePollHealth, type HealthLevel } from "@/core/heartbeat";
import { fmtMinuteOfDay, formatDualTime } from "@/core/format";
import { Badge, Card, btnGhost, type Tone } from "@/components/ui";
import { ActionButton } from "@/components/form-bits";
import { EventTable } from "@/components/event-table";
import { runDailyBarsNow, runNewsPollNow, runPricePollNow, sendTestMessage } from "@/server/actions/dashboard";
import { requireUser } from "@/server/auth-guard";

const HEALTH_TONE: Record<HealthLevel, Tone> = { ok: "green", warn: "amber", error: "red", idle: "slate" };

function sessionText(s: MarketSession): string {
    switch (s.reason) {
        case "open": return `เปิดอยู่ ปิด ${fmtMinuteOfDay(s.closeMin)} ET${s.holidayName ? " (ปิดเร็ว)" : ""}`;
        case "pre-open": return "ยังไม่เปิด (เปิด 09:30 ET)";
        case "closed": return "ปิดแล้ววันนี้";
        case "weekend": return "ปิด (เสาร์-อาทิตย์)";
        case "holiday": return `ปิด: ${s.holidayName}`;
    }
}

function Stat({ label, value }: { label: string; value: string }) {
    return (
        <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
            <div className="text-xs text-slate-500">{label}</div>
            <div className="mt-1 font-semibold">{value}</div>
        </div>
    );
}

function DashboardSkeleton() {
    return (
        <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {Array.from({ length: 4 }, (_, i) => (
                    <div key={i} className="h-20 animate-pulse rounded-lg bg-slate-100" />
                ))}
            </div>
            <div className="h-48 animate-pulse rounded-lg bg-slate-100" />
            <div className="h-64 animate-pulse rounded-lg bg-slate-100" />
        </>
    );
}

export const instant = false;

export default function DashboardPage() {
    return (
        <Suspense fallback={<DashboardSkeleton />}>
            <DashboardContent />
        </Suspense>
    );
}

async function DashboardContent() {
    await io();
    await requireUser(); // ตรวจสิทธิ์ก่อน query ข้อมูล
    // eslint-disable-next-line react-hooks/purity
    const now = new Date();

    const [session, leases, usage, tickers, rules, pending, failed, nextHoliday, recent] = await Promise.all([
        getSessionFromDb(now),
        prisma.jobLease.findMany({ orderBy: { job: "asc" } }),
        prisma.apiUsage.findMany({ where: { day: now.toISOString().slice(0, 10) } }),
        prisma.ticker.count({ where: { enabled: true } }),
        prisma.alertRule.count({ where: { enabled: true, ticker: { enabled: true } } }),
        prisma.alertEvent.count({ where: { deliveryStatus: "PENDING" } }),
        prisma.alertEvent.count({ where: { deliveryStatus: "FAILED" } }),
        prisma.marketHoliday.findFirst({ where: { date: { gte: nyDateToDbDate(nyParts(now).date) } }, orderBy: { date: "asc" } }),
        prisma.alertEvent.findMany({ orderBy: { triggeredAt: "desc" }, take: 8 }),
    ]);
    const health = pricePollHealth(session, leases.find((l) => l.job === "price-poll") ?? null, now);

    return (
        <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Stat label={`ตลาด NY (${session.date})`} value={sessionText(session)} />
                <Stat label="หุ้นที่เปิด / กฎที่เปิด" value={`${tickers} / ${rules}`} />
                <Stat label="รอส่ง / ส่งไม่สำเร็จ" value={`${pending} / ${failed}`} />
                <Stat label="API วันนี้ (UTC)" value={usage.length ? usage.map((u) => `${u.provider} ${u.count}`).join(", ") : "0"} />
            </div>

            <Card title="งานเบื้องหลัง" actions={<Badge tone={HEALTH_TONE[health.level]}>เช็กราคา: {health.text}</Badge>}>
                <table className="w-full text-sm">
                    <thead className="text-left text-slate-500">
                        <tr><th className="py-2 pr-3">งาน</th><th className="pr-3">รันล่าสุด</th><th className="pr-3">สถานะ</th><th>error</th></tr>
                    </thead>
                    <tbody>
                        {leases.map((l) => (
                            <tr key={l.job} className="border-t align-top">
                                <td className="py-2 pr-3 font-medium">{l.job}</td>
                                <td className="pr-3">{l.lastRunAt ? formatDualTime(l.lastRunAt) : "-"}</td>
                                <td className="pr-3">{l.lastStatus ?? "-"}</td>
                                <td className="max-w-xs truncate text-red-600" title={l.lastError ?? ""}>{l.lastError ?? ""}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
                <div className="mt-4 flex flex-wrap gap-4">
                    <ActionButton action={runPricePollNow} label="เช็กราคาตอนนี้" className={btnGhost} />
                    <ActionButton action={runDailyBarsNow} label="ดึงแท่งรายวัน + ประเมิน indicator" className={btnGhost} />
                    <ActionButton action={sendTestMessage} label="ส่งข้อความทดสอบ Telegram" className={btnGhost} />
                    <ActionButton action={runNewsPollNow} label="ดึงข่าวตอนนี้" className={btnGhost} />

                </div>
                {nextHoliday && (
                    <p className="mt-3 text-sm text-slate-500">
                        วันหยุด/ปิดเร็วถัดไป: {nextHoliday.date.toISOString().slice(0, 10)} {nextHoliday.name}
                        {nextHoliday.closeTimeEt ? ` (ปิด ${nextHoliday.closeTimeEt} ET)` : ""}
                    </p>
                )}
            </Card>

            <Card title="แจ้งเตือนล่าสุด" actions={<Link href="/history" className="text-sm text-blue-700 hover:underline">ดูทั้งหมด</Link>}>
                <EventTable events={recent} />
            </Card>
        </>
    );
}