import { Suspense } from "react";
import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireUser } from "@/server/auth-guard";
import { DELIVERY, RULE_TYPE_LABEL } from "@/lib/labels";
import { SymbolSchema } from "@/core/rule-params";
import { Card, btnGhost, input } from "@/components/ui";
import { EventTable } from "@/components/event-table";

const PAGE_SIZE = 50;
const TypeSchema = z.enum(["PRICE_CROSS", "EMA_CROSS", "RSI_LEVEL", "MACD_CROSS"]);
const StatusSchema = z.enum(["PENDING", "SENT", "FAILED"]);
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default function HistoryPage({ searchParams }: Props) {
    return (
        <>
            <h1 className="text-xl font-semibold">ประวัติการแจ้งเตือน</h1>
            <Suspense fallback={<div className="h-96 animate-pulse rounded-lg bg-slate-100" />}>
                <HistoryContent searchParams={searchParams} />
            </Suspense>
        </>
    );
}

async function HistoryContent({ searchParams }: Props) {
    await requireUser();
    const sp = await searchParams;
    const symbol = SymbolSchema.safeParse(first(sp.symbol) ?? "").data;
    const type = TypeSchema.safeParse(first(sp.type)).data;
    const status = StatusSchema.safeParse(first(sp.status)).data;
    const page = Math.max(1, Math.floor(Number(first(sp.page))) || 1);

    const where: Prisma.AlertEventWhereInput = {
        ...(symbol ? { symbol } : {}),
        ...(type ? { ruleType: type } : {}),
        ...(status ? { deliveryStatus: status } : {}),
    };
    const [total, events] = await Promise.all([
        prisma.alertEvent.count({ where }),
        prisma.alertEvent.findMany({ where, orderBy: { triggeredAt: "desc" }, skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE }),
    ]);
    const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
    const href = (p: number) => {
        const u = new URLSearchParams();
        if (symbol) u.set("symbol", symbol);
        if (type) u.set("type", type);
        if (status) u.set("status", status);
        u.set("page", String(p));
        return `/history?${u}`;
    };

    return (
        <>
            <Card>
                <form key={`${symbol}-${type}-${status}`} method="get" className="flex flex-wrap items-end gap-3 text-sm">
                    <label>หุ้น<input name="symbol" defaultValue={symbol ?? ""} placeholder="ทั้งหมด" className={`${input} mt-1 block w-28 uppercase`} /></label>
                    <label>ประเภท
                        <select name="type" defaultValue={type ?? ""} className={`${input} mt-1 block`}>
                            <option value="">ทั้งหมด</option>
                            {Object.entries(RULE_TYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                        </select>
                    </label>
                    <label>การส่ง
                        <select name="status" defaultValue={status ?? ""} className={`${input} mt-1 block`}>
                            <option value="">ทั้งหมด</option>
                            {Object.entries(DELIVERY).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                        </select>
                    </label>
                    <button className={btnGhost}>กรอง</button>
                    <Link href="/history" className="text-blue-700 hover:underline">ล้าง</Link>
                </form>
            </Card>
            <Card title={`ทั้งหมด ${total} รายการ`}>
                <EventTable events={events} showRetry />
                {pages > 1 && (
                    <div className="mt-4 flex items-center gap-3 text-sm">
                        {page > 1 && <Link href={href(page - 1)} className="text-blue-700 hover:underline">← ก่อนหน้า</Link>}
                        <span>หน้า {page}/{pages}</span>
                        {page < pages && <Link href={href(page + 1)} className="text-blue-700 hover:underline">ถัดไป →</Link>}
                    </div>
                )}
            </Card>
        </>
    );
}