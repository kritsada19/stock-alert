"use client";

import type { ActionState } from "@/lib/action-state";
import { FormMessage, useFormAction } from "./form-bits";
import { btnPrimary, input } from "./ui";

export function NewsSettingsForm(props: {
    action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
    enabled: boolean;
    keywords: string[];
    exclude: string[];
}) {
    const { state, pending, ref, onSubmit } = useFormAction(props.action);
    const area = `${input} mt-1 block w-full`;
    return (
        <form ref={ref} onSubmit={onSubmit} className="space-y-3 text-sm">
            <label className="flex items-center gap-2">
                <input type="checkbox" name="newsEnabled" defaultChecked={props.enabled} /> ส่งข่าวของหุ้นนี้
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
                <label>คีย์เวิร์ด (มีคำใดคำหนึ่ง)
                    <textarea name="newsKeywords" rows={4} defaultValue={props.keywords.join("\n")} className={area}
                        placeholder={"earnings\nguidance\ndowngrad*"} />
                </label>
                <label>คำที่ตัดออก
                    <textarea name="newsExcludeKeywords" rows={4} defaultValue={props.exclude.join("\n")} className={area}
                        placeholder={"rumor"} />
                </label>
            </div>
            <p className="text-xs text-slate-500">
                คั่นด้วยการขึ้นบรรทัดใหม่หรือจุลภาค · ไม่สนตัวพิมพ์เล็ก/ใหญ่ · ค้นทั้งหัวข้อและสรุป · คำอังกฤษต้องตรงทั้งคำ
                (ใส่ * ท้ายคำเพื่อค้นคำที่ขึ้นต้นด้วยคำนั้น) · ไม่มีคีย์เวิร์ด = ไม่ส่ง · แก้แล้วจะส่งเฉพาะข่าวที่ออกหลังจากนั้น
            </p>
            <button disabled={pending} className={btnPrimary}>{pending ? "กำลังบันทึก..." : "บันทึกการตั้งค่าข่าว"}</button>
            <FormMessage state={state} />
        </form>
    );
}