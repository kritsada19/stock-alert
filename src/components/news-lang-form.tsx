"use client";

import type { ActionState } from "@/lib/action-state";
import { FormMessage, useFormAction } from "./form-bits";
import { btnPrimary } from "./ui";

export function NewsLangForm(props: {
    action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
    lang: "th" | "en";
}) {
    const { state, pending, ref, onSubmit } = useFormAction(props.action);
    return (
        <form key={props.lang} ref={ref} onSubmit={onSubmit} className="flex flex-wrap items-center gap-3 text-sm">
            <label className="flex items-center gap-2">
                ส่งข่าวเป็นภาษา
                <select name="newsLang" defaultValue={props.lang} className="rounded border px-2 py-1">
                    <option value="th">ไทย (แปลอัตโนมัติ)</option>
                    <option value="en">อังกฤษ (ต้นฉบับ)</option>
                </select>
            </label>
            <button disabled={pending} className={btnPrimary}>{pending ? "กำลังบันทึก..." : "บันทึก"}</button>
            <FormMessage state={state} />
        </form>
    );
}