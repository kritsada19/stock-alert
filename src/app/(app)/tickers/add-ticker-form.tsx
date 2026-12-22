"use client";

import { addTicker } from "@/server/actions/tickers";
import { FormMessage, useFormAction } from "@/components/form-bits";
import { btnPrimary, input } from "@/components/ui";

export function AddTickerForm() {
    const { state, pending, ref, onSubmit } = useFormAction(addTicker, { resetOnSuccess: true });
    return (
        <form ref={ref} onSubmit={onSubmit} className="space-y-2">
            <div className="flex flex-wrap items-end gap-3 text-sm">
                <label>สัญลักษณ์
                    <input name="symbol" required maxLength={10} placeholder="AAPL" className={`${input} mt-1 block w-28 uppercase`} />
                </label>
                <label>ชื่อ (ไม่บังคับ)
                    <input name="name" maxLength={100} className={`${input} mt-1 block w-56`} />
                </label>
                <button disabled={pending} className={btnPrimary}>{pending ? "กำลังตรวจ..." : "เพิ่ม"}</button>
            </div>
            <FormMessage state={state} />
        </form>
    );
}