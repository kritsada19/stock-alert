import { Suspense } from "react";
import { io } from "next/cache";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { getEnv } from "@/lib/env";
import { stateLabel } from "@/lib/labels";
import { ruleToFormDefaults } from "@/lib/rule-form-defaults";
import { describeRule } from "@/core/rule-describe";
import { dbDateToIso } from "@/core/market-calendar";
import { fmtDuration, fmtPrice, formatDualTime } from "@/core/format";
import { Badge, Card, btnDanger, btnGhost } from "@/components/ui";
import { ConfirmButton, SubmitButton } from "@/components/form-bits";
import { RuleForm } from "@/components/rule-form";
import { EventTable } from "@/components/event-table";
import { deleteRule, saveRule, toggleRule } from "@/server/actions/rules";
import { deleteTicker, toggleTicker } from "@/server/actions/tickers";
import { requireUser } from "@/server/auth-guard";
import { NewsSettingsForm } from "@/components/news-settings-form";
import { NewsTable } from "@/components/news-table";
import { saveNewsSettings } from "@/server/actions/news";

export const instant = false;

type Props = { params: Promise<{ id: string }> };

function TickerSkeleton() {
    return (
        <>
            <div className="h-8 w-64 animate-pulse rounded-lg bg-slate-100" />
            <div className="h-40 animate-pulse rounded-lg bg-slate-100" />
            <div className="h-64 animate-pulse rounded-lg bg-slate-100" />
        </>
    );
}

export default function TickerPage({ params }: Props) {
    return (
        <Suspense fallback={<TickerSkeleton />}>
            <TickerContent params={params} />
        </Suspense>
    );
}

async function TickerContent({ params }: Props) {
    await io();
    await requireUser();
    const { id } = await params;
    const ticker = await prisma.ticker.findUnique({ where: { id }, include: { rules: { orderBy: { createdAt: "asc" } } } });
    if (!ticker) notFound();
    const [events, barStats, news] = await Promise.all([
        prisma.alertEvent.findMany({ where: { symbol: ticker.symbol }, orderBy: { triggeredAt: "desc" }, take: 10 }),
        prisma.dailyBar.aggregate({ where: { tickerId: id }, _count: { _all: true }, _max: { date: true } }),
        prisma.newsItem.findMany({
            where: { tickerId: id }, orderBy: { publishedAt: "desc" }, take: 10,
            include: { ticker: { select: { symbol: true } } },
        }),

    ]);
    const latestBar = barStats._max.date
        ? await prisma.dailyBar.findUnique({ where: { tickerId_date: { tickerId: id, date: barStats._max.date } } })
        : null;
    const defaultCooldown = getEnv().DEFAULT_COOLDOWN_MINUTES;
    // eslint-disable-next-line react-hooks/purity
    const now = new Date();

    return (
        <>
            <div className="flex flex-wrap items-center gap-3">
                <Link href="/tickers" className="text-sm text-blue-700 hover:underline">← หุ้นทั้งหมด</Link>
                <h1 className="text-xl font-semibold">{ticker.symbol}</h1>
                {ticker.name && <span className="text-slate-500">{ticker.name}</span>}
                {ticker.enabled ? <Badge tone="green">เปิด</Badge> : <Badge tone="slate">ปิด</Badge>}
                <div className="ml-auto flex gap-2">
                    <form action={toggleTicker.bind(null, ticker.id)}>
                        <SubmitButton className={btnGhost}>{ticker.enabled ? "ปิดหุ้นนี้" : "เปิดหุ้นนี้"}</SubmitButton>
                    </form>
                    <form action={deleteTicker.bind(null, ticker.id, true)}>
                        <ConfirmButton className={btnDanger} message={`ลบ ${ticker.symbol} และกฎทั้งหมด?`}>ลบหุ้น</ConfirmButton>
                    </form>
                </div>
            </div>

            <p className="text-sm text-slate-500">
                แท่งรายวันใน DB: {barStats._count._all} แท่ง
                {latestBar ? ` · ล่าสุด ${dbDateToIso(latestBar.date)} ปิด ${fmtPrice(latestBar.close)}` : " · ยังไม่มี (จะดึงเมื่อมีกฎ indicator)"}
            </p>

            <Card title="เพิ่มกฎ">
                <RuleForm action={saveRule.bind(null, ticker.id, null)} submitLabel="เพิ่มกฎ" defaultCooldown={defaultCooldown} resetOnSuccess />
            </Card>

            <Card title={`กฎ (${ticker.rules.length})`}>
                {ticker.rules.length === 0 && <p className="text-sm text-slate-500">ยังไม่มีกฎ</p>}
                <ul className="space-y-3">
                    {ticker.rules.map((r) => {
                        const cooldownUntil = r.cooldownUntil && r.cooldownUntil > now ? r.cooldownUntil : null;
                        return (
                            <li key={r.id} className="rounded-md border border-slate-200 p-3">
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="font-medium">{describeRule(r)}</span>
                                    {r.enabled ? <Badge tone="green">เปิด</Badge> : <Badge tone="slate">ปิด</Badge>}
                                    <Badge tone="blue">{stateLabel(r.type, r.state)}</Badge>
                                    {cooldownUntil && <Badge tone="amber">พักถึง {formatDualTime(cooldownUntil)}</Badge>}
                                    <div className="ml-auto flex gap-2">
                                        <form action={toggleRule.bind(null, r.id)}>
                                            <SubmitButton className={btnGhost}>{r.enabled ? "ปิด" : "เปิด"}</SubmitButton>
                                        </form>
                                        <form action={deleteRule.bind(null, r.id)}>
                                            <ConfirmButton className={btnDanger} message="ลบกฎนี้? (ประวัติแจ้งเตือนยังอยู่)">ลบ</ConfirmButton>
                                        </form>
                                    </div>
                                </div>
                                <p className="mt-1 text-xs text-slate-500">
                                    {r.type === "PRICE_CROSS" ? (
                                        <>
                                            ราคาที่เช็กล่าสุด: {r.lastPrice != null ? fmtPrice(r.lastPrice) : "-"}
                                            {" · "}พักเตือน {fmtDuration(r.cooldownMinutes ?? defaultCooldown)}{r.cooldownMinutes == null ? " (ค่าเริ่มต้น)" : ""}
                                        </>
                                    ) : (
                                        <>แท่งที่ประเมินล่าสุด: {r.lastBarDate ? dbDateToIso(r.lastBarDate) : "-"}</>
                                    )}
                                    {" · "}เตือนล่าสุด: {r.lastTriggeredAt ? formatDualTime(r.lastTriggeredAt) : "-"}
                                    {r.note ? ` · ${r.note}` : ""}
                                    <span className="ml-1 text-slate-400">({r.id})</span>
                                </p>
                                <details className="mt-2">
                                    <summary className="cursor-pointer text-sm text-blue-700">แก้ไข</summary>
                                    <div className="mt-2">
                                        <RuleForm
                                            action={saveRule.bind(null, ticker.id, r.id)}
                                            submitLabel="บันทึก"
                                            defaultCooldown={defaultCooldown}
                                            defaults={ruleToFormDefaults(r)}
                                            lockType
                                        />
                                    </div>
                                </details>
                            </li>
                        );
                    })}
                </ul>
            </Card>

            <Card
                title="ข่าว"
                actions={ticker.newsEnabled && ticker.newsSince
                    ? <span className="text-xs text-slate-500">ส่งข่าวที่ออกหลัง {formatDualTime(ticker.newsSince)}</span>
                    : null}
            >
                <NewsSettingsForm
                    action={saveNewsSettings.bind(null, ticker.id)}
                    enabled={ticker.newsEnabled}
                    keywords={ticker.newsKeywords}
                    exclude={ticker.newsExcludeKeywords}
                />
                <div className="mt-4"><NewsTable items={news} /></div>
            </Card>

            <Card title="แจ้งเตือนล่าสุดของหุ้นนี้"><EventTable events={events} showRetry /></Card>
        </>
    );
}