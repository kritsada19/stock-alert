import { Suspense } from "react";
import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { NEWS_STATUS } from "@/lib/labels";
import { SymbolSchema } from "@/core/rule-params";
import { Card, btnGhost, input } from "@/components/ui";
import { NewsTable } from "@/components/news-table";
import { getNewsLang } from "@/lib/settings";
import { saveNewsLang } from "@/server/actions/news";
import { NewsLangForm } from "@/components/news-lang-form";
import { getNewsFilter } from "@/lib/settings";
import { saveNewsFilter } from "@/server/actions/news";
import { NewsFilterForm } from "@/components/news-filter-form";


const PAGE_SIZE = 50;
const StatusSchema = z.enum(["PENDING", "SENT", "FAILED", "SKIPPED"]);
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const filter = await getNewsFilter();

const sourceStats = await prisma.newsItem.groupBy({

    by: ["source"],

    where: { source: { not: null }, publishedAt: { gte: new Date(Date.now() - 7 * 86_400_000) } },

    _count: { source: true },

    orderBy: { _count: { source: "desc" } },

    take: 20,

});

const seenSources = sourceStats.map((r) => ({ source: r.source!, count: r._count.source }));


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
    const lang = await getNewsLang();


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
            <Card title="ภาษาของข่าว">
                <NewsLangForm action={saveNewsLang} lang={lang} />
            </Card>
            <Card title="ตัวกรองข่าวสำคัญ">
                <NewsFilterForm action={saveNewsFilter} value={filter} seenSources={seenSources} />
            </Card>

            <Card title={`หุ้นที่ติดตามข่าว (${tracked.length})`}>
                {tracked.length === 0 ? (
                    <p className="text-sm text-slate-500">ยังไม่มี เปิดได้ที่หน้าของแต่ละหุ้น</p>
                ) : (
                    <div className="flex flex-wrap gap-3 text-sm">
                        {tracked.map((t) => (
                            <Link key={t.id} href={`/tickers/${t.id}`} className="font-medium text-blue-700 hover:underline">
                                {t.symbol}{!t.enabled && <span className="font-normal text-slate-400"> (หุ้นปิดอยู่)</span>}
                            </Link>
                        ))}
                    </div>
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