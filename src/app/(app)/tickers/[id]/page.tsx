import { Suspense } from "react";
import Link from "next/link";
import { io } from "next/cache";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { getEnv } from "@/lib/env";
import { requireUser } from "@/server/auth-guard";
import { RULE_STATE_LABEL } from "@/lib/labels";
import { PriceCrossParams } from "@/core/rule-params";
import { describeRule } from "@/core/rule-describe";
import { fmtDuration, fmtPrice, formatDualTime } from "@/core/format";
import { Badge, Card, btnDanger, btnGhost } from "@/components/ui";
import { ConfirmButton, SubmitButton } from "@/components/form-bits";
import { RuleForm } from "@/components/rule-form";
import { EventTable } from "@/components/event-table";
import { deleteRule, saveRule, toggleRule } from "@/server/actions/rules";
import { deleteTicker, toggleTicker } from "@/server/actions/tickers";

type Props = { params: Promise<{ id: string }> };

export default function TickerPage({ params }: Props) {
    return (
        <Suspense fallback={<div className="h-96 animate-pulse rounded-lg bg-slate-100" />}>
            <TickerDetail params={params} />
        </Suspense>
    );
}

async function TickerDetail({ params }: Props) {
    await requireUser();
    const { id } = await params;
    const ticker = await prisma.ticker.findUnique({ where: { id }, include: { rules: { orderBy: { createdAt: "asc" } } } });
    if (!ticker) notFound();
    const events = await prisma.alertEvent.findMany({ where: { symbol: ticker.symbol }, orderBy: { triggeredAt: "desc" }, take: 10 });
    const defaultCooldown = getEnv().DEFAULT_COOLDOWN_MINUTES;
    await io();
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

            <Card title="เพิ่มกฎราคาเป้า">
                <RuleForm action={saveRule.bind(null, ticker.id, null)} submitLabel="เพิ่มกฎ" defaultCooldown={defaultCooldown} resetOnSuccess />
            </Card>

            <Card title={`กฎ (${ticker.rules.length})`}>
                {ticker.rules.length === 0 && <p className="text-sm text-slate-500">ยังไม่มีกฎ</p>}
                <ul className="space-y-3">
                    {ticker.rules.map((r) => {
                        const p = PriceCrossParams.safeParse(r.params);
                        const cooldownUntil = r.cooldownUntil && r.cooldownUntil > now ? r.cooldownUntil : null;
                        return (
                            <li key={r.id} className="rounded-md border border-slate-200 p-3">
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="font-medium">{describeRule(r)}</span>
                                    {r.enabled ? <Badge tone="green">เปิด</Badge> : <Badge tone="slate">ปิด</Badge>}
                                    <Badge tone="blue">{RULE_STATE_LABEL[r.state]}</Badge>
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
                                    ราคาที่เช็กล่าสุด: {r.lastPrice != null ? fmtPrice(r.lastPrice) : "-"}
                                    {" · "}พักเตือน {fmtDuration(r.cooldownMinutes ?? defaultCooldown)}{r.cooldownMinutes == null ? " (ค่าเริ่มต้น)" : ""}
                                    {" · "}เตือนล่าสุด: {r.lastTriggeredAt ? formatDualTime(r.lastTriggeredAt) : "-"}
                                    {r.note ? ` · ${r.note}` : ""}
                                </p>
                                {r.type === "PRICE_CROSS" && (
                                    <details className="mt-2">
                                        <summary className="cursor-pointer text-sm text-blue-700">แก้ไข</summary>
                                        <div className="mt-2">
                                            <RuleForm
                                                action={saveRule.bind(null, ticker.id, r.id)}
                                                submitLabel="บันทึก"
                                                defaultCooldown={defaultCooldown}
                                                defaults={{
                                                    direction: r.direction,
                                                    target: p.success ? String(p.data.target) : "",
                                                    cooldownMinutes: r.cooldownMinutes?.toString() ?? "",
                                                    note: r.note ?? "",
                                                }}
                                            />
                                        </div>
                                    </details>
                                )}
                            </li>
                        );
                    })}
                </ul>
            </Card>

            <Card title="แจ้งเตือนล่าสุดของหุ้นนี้"><EventTable events={events} showRetry /></Card>
        </>
    );
}