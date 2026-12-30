"use client";

import type { ActionState } from "@/lib/action-state";
import type { NewsFilterConfig } from "@/core/news-importance";
import { FormMessage, useFormAction } from "./form-bits";
import { btnPrimary } from "./ui";

export function NewsFilterForm(props: {
    action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
    value: NewsFilterConfig;
    seenSources: { source: string; count: number }[];
}) {
    const { state, pending, ref, onSubmit } = useFormAction(props.action);
    return (
        <form key={JSON.stringify(props.value)} ref={ref} onSubmit={onSubmit} className="space-y-3 text-sm">
            <label className="flex items-center gap-2">
                <input type="checkbox" name="mentionOnly" defaultChecked={props.value.mentionOnly} />
                ส่งเฉพาะข่าวที่มีชื่อหุ้นหรือชื่อบริษัทในหัวข้อข่าว
            </label>
            <label className="block">
                <span>แหล่งข่าวที่อนุญาต (บรรทัดละ 1 ชื่อ เว้นว่าง = ทุกแหล่ง)</span>
                <textarea name="sources" rows={4} defaultValue={props.value.sources.join("\n")}
                    className="mt-1 w-full rounded border px-2 py-1 font-mono" placeholder={"Reuters\nCNBC\nMarketWatch"} />
            </label>
            {props.seenSources.length > 0 && (
                <p className="text-xs text-slate-500">
                    แหล่งข่าวที่พบใน 7 วันล่าสุด: {props.seenSources.map((s) => `${s.source} (${s.count})`).join(", ")}
                </p>
            )}
            <button disabled={pending} className={btnPrimary}>{pending ? "กำลังบันทึก..." : "บันทึกตัวกรอง"}</button>
            <FormMessage state={state} />
        </form>
    );
}