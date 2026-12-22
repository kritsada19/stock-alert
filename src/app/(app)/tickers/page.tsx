import { Suspense } from "react";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireUser } from "@/server/auth-guard";
import { Badge, Card, btnDanger, btnGhost } from "@/components/ui";
import { ConfirmButton, SubmitButton } from "@/components/form-bits";
import { deleteTicker, toggleTicker } from "@/server/actions/tickers";
import { AddTickerForm } from "./add-ticker-form";

export default function TickersPage() {
    return (
        <>
            <h1 className="text-xl font-semibold">หุ้นและกฎแจ้งเตือน</h1>
            <Card title="เพิ่มหุ้น"><AddTickerForm /></Card>
            <Suspense fallback={<div className="h-64 animate-pulse rounded-lg bg-slate-100" />}>
                <TickerList />
            </Suspense>
        </>
    );
}

async function TickerList() {
    await requireUser();
    const tickers = await prisma.ticker.findMany({
        orderBy: { symbol: "asc" },
        include: { rules: { select: { enabled: true } } },
    });

    return (
        <Card title={`รายชื่อหุ้น (${tickers.length})`}>
            {tickers.length === 0 ? (
                <p className="text-sm text-slate-500">ยังไม่มีหุ้น</p>
            ) : (
                <table className="w-full text-sm">
                    <thead className="text-left text-slate-500">
                        <tr><th className="py-2">สัญลักษณ์</th><th>ชื่อ</th><th>สถานะ</th><th>กฎ (เปิด/ทั้งหมด)</th><th className="text-right">จัดการ</th></tr>
                    </thead>
                    <tbody>
                        {tickers.map((t) => (
                            <tr key={t.id} className="border-t">
                                <td className="py-2 font-medium">
                                    <Link href={`/tickers/${t.id}`} className="text-blue-700 hover:underline">{t.symbol}</Link>
                                </td>
                                <td>{t.name ?? "-"}</td>
                                <td>{t.enabled ? <Badge tone="green">เปิด</Badge> : <Badge tone="slate">ปิด</Badge>}</td>
                                <td>{t.rules.filter((r) => r.enabled).length}/{t.rules.length}</td>
                                <td>
                                    <div className="flex justify-end gap-2">
                                        <form action={toggleTicker.bind(null, t.id)}>
                                            <SubmitButton className={btnGhost}>{t.enabled ? "ปิด" : "เปิด"}</SubmitButton>
                                        </form>
                                        <form action={deleteTicker.bind(null, t.id, false)}>
                                            <ConfirmButton className={btnDanger} message={`ลบ ${t.symbol} และกฎทั้งหมด? (ประวัติแจ้งเตือนยังอยู่)`}>ลบ</ConfirmButton>
                                        </form>
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            )}
        </Card>
    );
}