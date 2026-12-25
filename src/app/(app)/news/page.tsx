import { Suspense } from "react";
import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { NEWS_STATUS } from "@/lib/labels";
import { SymbolSchema } from "@/core/rule-params";
import { Card, btnGhost, input } from "@/components/ui";
import { NewsTable } from "@/components/news-table";

const PAGE_SIZE = 50;
const StatusSchema = z.enum(["PENDING", "SENT", "FAILED", "SKIPPED"]);
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function NewsPage({ searchParams }: { searchParams: SearchParams }) {
    return (
        <>
            <h1 className="text-xl font-semibold">ข่าว</h1>
            <Suspense fallback={<p className="text-sm text-slate-500">กำลังโหลด...</p>}>
                <NewsContent searchParams={searchParams} />
            </Suspense>
        </>
    );
}

async function NewsContent({ searchParams }: { searchParams: SearchParams }) {
    const sp = await searchParams;
    const symbol = SymbolSchema.safeParse(first(sp.symbol) ?? "").data;
    const status = StatusSchema.safeParse(first(sp.status)).data;
    const page = Math.max(1, Math.floor(Number(first(sp.page))) || 1);

    const where: Prisma.NewsItemWhereInput = {
        ...(symbol ? { ticker: { symbol } } : {}),
        ...(status ? { status } : {}),
    };
    const [total, items, tracked] = await Promise.all([
        prisma.newsItem.count({ where }),
        prisma.newsItem.findMany({
            where, orderBy: { publishedAt: "desc" }, skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE,
            include: { ticker: { select: { symbol: true } } },
        }),
        prisma.ticker.findMany({ where: { newsEnabled: true }, orderBy: { symbol: "asc" } }),
    ]);
    const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
    const href = (p: number) => {
        const u = new URLSearchParams();
        if (symbol) u.set("symbol", symbol);
        if (status) u.set("status", status);
        u.set("page", String(p));
        return `/news?${u}`;
    };

    return (
        <>
            <Card title={`หุ้นที่ติดตามข่าว (${tracked.length})`}>
                {tracked.length === 0 ? (
                    <p className="text-sm text-slate-500">ยังไม่มี ตั้งค่าได้ที่หน้าของแต่ละหุ้น</p>
                ) : (
                    <ul className="space-y-1 text-sm">
                        {tracked.map((t) => (
                            <li key={t.id}>
                                <Link href={`/tickers/${t.id}`} className="font-medium text-blue-700 hover:underline">{t.symbol}</Link>
                                {!t.enabled && <span className="text-slate-400"> (หุ้นปิดอยู่)</span>}
                                {": "}
                                {t.newsKeywords.length ? t.newsKeywords.join(", ") : <span className="text-amber-700">ไม่มีคีย์เวิร์ด (ไม่ส่ง)</span>}
                                {t.newsExcludeKeywords.length > 0 && <span className="text-slate-500"> · ตัดออก: {t.newsExcludeKeywords.join(", ")}</span>}
                            </li>
                        ))}
                    </ul>
                )}
            </Card>
            <Card>
                <form key={`${symbol ?? ""}|${status ?? ""}`} method="get" className="flex flex-wrap items-end gap-3 text-sm">
                    <label>หุ้น<input name="symbol" defaultValue={symbol ?? ""} placeholder="ทั้งหมด" className={`${input} mt-1 block w-28 uppercase`} /></label>
                    <label>สถานะ
                        <select name="status" defaultValue={status ?? ""} className={`${input} mt-1 block`}>
                            <option value="">ทั้งหมด</option>
                            {Object.entries(NEWS_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                        </select>
                    </label>
                    <button className={btnGhost}>กรอง</button>
                    <Link href="/news" className="text-blue-700 hover:underline">ล้าง</Link>
                </form>
            </Card>
            <Card title={`ทั้งหมด ${total} รายการ`}>
                <NewsTable items={items} />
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