import type { AlertEvent } from "@prisma/client";
import { formatDualTime, telegramHtmlToText } from "@/core/format";
import { DELIVERY, RULE_TYPE_LABEL } from "@/lib/labels";
import { retryEvent } from "@/server/actions/history";
import { Badge, btnGhost } from "./ui";
import { SubmitButton } from "./form-bits";

export function EventTable({ events, showRetry = false }: { events: AlertEvent[]; showRetry?: boolean }) {
    if (!events.length) return <p className="text-sm text-slate-500">ยังไม่มีการแจ้งเตือน</p>;
    return (
        <div className="overflow-x-auto">
            <table className="w-full text-sm">
                <thead className="text-left text-slate-500">
                    <tr><th className="py-2 pr-3">เวลา</th><th className="pr-3">หุ้น</th><th className="pr-3">ประเภท</th><th className="pr-3">ข้อความ</th><th>การส่ง</th></tr>
                </thead>
                <tbody>
                    {events.map((e) => (
                        <tr key={e.id} className="border-t align-top">
                            <td className="whitespace-nowrap py-2 pr-3">{formatDualTime(e.triggeredAt)}</td>
                            <td className="pr-3 font-medium">{e.symbol}</td>
                            <td className="pr-3">
                                {RULE_TYPE_LABEL[e.ruleType]}
                                {!e.ruleId && <span className="block text-xs text-slate-400">(กฎถูกลบแล้ว)</span>}
                            </td>
                            <td className="whitespace-pre-line pr-3">{telegramHtmlToText(e.message)}</td>
                            <td className="space-y-1">
                                <Badge tone={DELIVERY[e.deliveryStatus].tone}>{DELIVERY[e.deliveryStatus].label}</Badge>
                                {e.attempts > 1 && <div className="text-xs text-slate-500">ลอง {e.attempts} ครั้ง</div>}
                                {e.lastError && e.deliveryStatus !== "SENT" && (
                                    <div className="max-w-56 truncate text-xs text-red-600" title={e.lastError}>{e.lastError}</div>
                                )}
                                {showRetry && e.deliveryStatus !== "SENT" && (
                                    <form action={retryEvent.bind(null, e.id)}>
                                        <SubmitButton className={btnGhost} pendingText="กำลังส่ง...">ส่งอีกครั้ง</SubmitButton>
                                    </form>
                                )}
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}