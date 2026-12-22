"use client";

import type { ActionState } from "@/lib/action-state";
import { FormMessage, useFormAction } from "./form-bits";
import { btnPrimary, input } from "./ui";

export interface RuleFormDefaults {
    direction: "UP" | "DOWN" | "BOTH";
    target: string;
    cooldownMinutes: string;
    note: string;
}
const EMPTY: RuleFormDefaults = { direction: "BOTH", target: "", cooldownMinutes: "", note: "" };

export function RuleForm(props: {
    action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
    defaults?: RuleFormDefaults;
    submitLabel: string;
    defaultCooldown: number;
    resetOnSuccess?: boolean;
}) {
    const d = props.defaults ?? EMPTY;
    const { state, pending, ref, onSubmit } = useFormAction(props.action, { resetOnSuccess: props.resetOnSuccess });
    const field = `${input} mt-1 block`;
    return (
        <form ref={ref} onSubmit={onSubmit} className="space-y-2">
            <input type="hidden" name="type" value="PRICE_CROSS" />
            <div className="flex flex-wrap items-end gap-3 text-sm">
                <label>ทิศทาง
                    <select name="direction" defaultValue={d.direction} className={field}>
                        <option value="UP">ข้ามขึ้น</option>
                        <option value="DOWN">หลุดลง</option>
                        <option value="BOTH">ทั้งสองทาง</option>
                    </select>
                </label>
                <label>ราคาเป้า (USD)
                    <input name="target" type="number" step="any" min="0" required defaultValue={d.target} className={`${field} w-32`} />
                </label>
                <label>พักเตือน (นาที)
                    <input name="cooldownMinutes" type="number" min="0" max="10080" step="1" defaultValue={d.cooldownMinutes}
                        placeholder={`ค่าเริ่มต้น ${props.defaultCooldown}`} className={`${field} w-36`} />
                </label>
                <label className="min-w-48 grow">โน้ต
                    <input name="note" maxLength={200} defaultValue={d.note} className={`${field} w-full`} />
                </label>
                <button disabled={pending} className={btnPrimary}>{pending ? "กำลังบันทึก..." : props.submitLabel}</button>
            </div>
            <FormMessage state={state} />
        </form>
    );
}