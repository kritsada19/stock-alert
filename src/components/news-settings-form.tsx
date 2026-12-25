"use client";

import type { ActionState } from "@/lib/action-state";
import { FormMessage, useFormAction } from "./form-bits";
import { btnPrimary } from "./ui";

export function NewsSettingsForm(props: {
    action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
    enabled: boolean;
}) {
    const { state, pending, ref, onSubmit } = useFormAction(props.action);
    return (
        <form ref={ref} onSubmit={onSubmit} className="flex flex-wrap items-center gap-3 text-sm">
            <label className="flex items-center gap-2">
                <input type="checkbox" name="newsEnabled" defaultChecked={props.enabled} /> ส่งทุกข่าวของหุ้นนี้
            </label>
            <button disabled={pending} className={btnPrimary}>{pending ? "กำลังบันทึก..." : "บันทึก"}</button>
            <FormMessage state={state} />
        </form>
    );
}