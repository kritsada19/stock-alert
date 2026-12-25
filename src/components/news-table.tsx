import type { NewsItem } from "@prisma/client";
import { formatDualTime } from "@/core/format";
import { isHttpUrl } from "@/core/url";
import { NEWS_STATUS } from "@/lib/labels";
import { retryNews } from "@/server/actions/news";
import { Badge, btnGhost } from "./ui";
import { SubmitButton } from "./form-bits";

type Row = NewsItem & { ticker: { symbol: string } };

export function NewsTable({ items }: { items: Row[] }) {
    if (!items.length) return <p className="text-sm text-slate-500">ยังไม่มีข่าวที่ตรงคีย์เวิร์ด</p>;
    return (
        <div className="overflow-x-auto">
            <table className="w-full text-sm">
                <thead className="text-left text-slate-500">
                    <tr><th className="py-2 pr-3">เผยแพร่</th><th className="pr-3">หุ้น</th><th className="pr-3">ข่าว</th><th className="pr-3">คีย์เวิร์ด</th><th>สถานะ</th></tr>
                </thead>
                <tbody>
                    {items.map((n) => (
                        <tr key={n.id} className="border-t align-top">
                            <td className="whitespace-nowrap py-2 pr-3">{formatDualTime(n.publishedAt)}</td>
                            <td className="pr-3 font-medium">{n.ticker.symbol}</td>
                            <td className="pr-3">
                                {isHttpUrl(n.url)
                                    ? <a href={n.url} target="_blank" rel="noopener noreferrer" className="text-blue-700 hover:underline">{n.headline}</a>
                                    : n.headline}
                                {n.source && <span className="block text-xs text-slate-500">{n.source}</span>}
                            </td>
                            <td className="pr-3">{n.matchedKeywords.join(", ")}</td>
                            <td className="space-y-1">
                                <Badge tone={NEWS_STATUS[n.status].tone}>{NEWS_STATUS[n.status].label}</Badge>
                                {n.skipReason && <div className="text-xs text-slate-500">{n.skipReason}</div>}
                                {n.lastError && n.status !== "SENT" && (
                                    <div className="max-w-56 truncate text-xs text-red-600" title={n.lastError}>{n.lastError}</div>
                                )}
                                {n.status === "FAILED" && (
                                    <form action={retryNews.bind(null, n.id)}>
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