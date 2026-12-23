"use client";

import { useState } from "react";
import type { ActionState } from "@/lib/action-state";
import { FormMessage, useFormAction } from "./form-bits";
import { btnPrimary, input } from "./ui";

export type RuleTypeValue = "PRICE_CROSS" | "EMA_CROSS" | "RSI_LEVEL" | "MACD_CROSS";
type Dir = "UP" | "DOWN" | "BOTH";

export interface RuleFormDefaults {
    type: RuleTypeValue;
    direction: Dir;
    note: string;
    target?: string;
    cooldownMinutes?: string;
    fast?: string;
    slow?: string;
    period?: string;
    level?: string;
    signal?: string;
    mode?: "SIGNAL" | "ZERO";
}

const TYPE_LABEL: Record<RuleTypeValue, string> = {
    PRICE_CROSS: "ราคาเป้า", EMA_CROSS: "EMA cross", RSI_LEVEL: "RSI ข้ามระดับ", MACD_CROSS: "MACD cross",
};
const DIR_LABEL: Record<RuleTypeValue, Record<Dir, string>> = {
    PRICE_CROSS: { UP: "ข้ามขึ้น", DOWN: "หลุดลง", BOTH: "ทั้งสองทาง" },
    EMA_CROSS: { UP: "ตัดขึ้น", DOWN: "ตัดลง", BOTH: "ทั้งสองทาง" },
    RSI_LEVEL: { UP: "ขึ้นเหนือระดับ", DOWN: "ลงใต้ระดับ", BOTH: "ทั้งสองทาง" },
    MACD_CROSS: { UP: "ตัดขึ้น", DOWN: "ตัดลง", BOTH: "ทั้งสองทาง" },
};
const PRESETS: Record<RuleTypeValue, Partial<RuleFormDefaults>> = {
    PRICE_CROSS: {},
    EMA_CROSS: { fast: "12", slow: "26" },
    RSI_LEVEL: { period: "14", level: "70" },
    MACD_CROSS: { fast: "12", slow: "26", signal: "9", mode: "SIGNAL" },
};

function Num(p: { name: string; label: string; value?: string; w?: string; step?: string; min?: string; max?: string; placeholder?: string; title?: string; required?: boolean }) {
    const { label, value, w = "w-24", ...rest } = p;
    return (
        <label>{label}
            <input type="number" defaultValue={value} className={`${input} mt-1 block ${w}`} {...rest} />
        </label>
    );
}

export function RuleForm(props: {
    action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
    defaults?: RuleFormDefaults;
    submitLabel: string;
    defaultCooldown: number;
    resetOnSuccess?: boolean;
    lockType?: boolean;
}) {
    const [type, setType] = useState<RuleTypeValue>(props.defaults?.type ?? "PRICE_CROSS");
    const d: Partial<RuleFormDefaults> =
        props.defaults?.type === type ? props.defaults : { direction: "BOTH", ...PRESETS[type] };
    const { state, pending, ref, onSubmit } = useFormAction(props.action, { resetOnSuccess: props.resetOnSuccess });
    const field = `${input} mt-1 block`;

    return (
        <form ref={ref} onSubmit={onSubmit} className="space-y-2">
            <div className="flex flex-wrap items-end gap-3 text-sm">
                {props.lockType ? (
                    <input type="hidden" name="type" value={type} />
                ) : (
                    <label>ประเภท
                        <select name="type" value={type} onChange={(e) => setType(e.target.value as RuleTypeValue)} className={field}>
                            {(Object.keys(TYPE_LABEL) as RuleTypeValue[]).map((t) => <option key={t} value={t}>{TYPE_LABEL[t]}</option>)}
                        </select>
                    </label>
                )}
                <div key={type} className="contents">
                    <label>ทิศทาง
                        <select name="direction" defaultValue={d.direction ?? "BOTH"} className={field}>
                            {(["UP", "DOWN", "BOTH"] as const).map((v) => <option key={v} value={v}>{DIR_LABEL[type][v]}</option>)}
                        </select>
                    </label>

                    {type === "PRICE_CROSS" && (
                        <>
                            <Num name="target" label="ราคาเป้า (USD)" value={d.target} w="w-32" step="any" min="0" required />
                            <Num name="cooldownMinutes" label="พักเตือน (นาที)" value={d.cooldownMinutes} w="w-36" step="1" min="0" max="10080"
                                placeholder={`ค่าเริ่มต้น ${props.defaultCooldown}`} />
                        </>
                    )}
                    {type === "EMA_CROSS" && (
                        <>
                            <Num name="fast" label="EMA เร็ว" value={d.fast} step="1" min="1" max="400" required title="1 = ใช้ราคาปิด" />
                            <Num name="slow" label="EMA ช้า" value={d.slow} step="1" min="2" max="400" required />
                        </>
                    )}
                    {type === "RSI_LEVEL" && (
                        <>
                            <Num name="period" label="คาบ RSI" value={d.period} step="1" min="2" max="100" required />
                            <Num name="level" label="ระดับ" value={d.level} step="any" min="0" max="100" required />
                        </>
                    )}
                    {type === "MACD_CROSS" && (
                        <>
                            <Num name="fast" label="fast" value={d.fast} w="w-20" step="1" min="1" max="100" required />
                            <Num name="slow" label="slow" value={d.slow} w="w-20" step="1" min="2" max="200" required />
                            <Num name="signal" label="signal" value={d.signal} w="w-20" step="1" min="1" max="100" required />
                            <label>ตัดกับ
                                <select name="mode" defaultValue={d.mode ?? "SIGNAL"} className={field}>
                                    <option value="SIGNAL">เส้น Signal</option>
                                    <option value="ZERO">เส้นศูนย์</option>
                                </select>
                            </label>
                        </>
                    )}

                    <label className="min-w-48 grow">โน้ต
                        <input name="note" maxLength={200} defaultValue={d.note ?? ""} className={`${field} w-full`} />
                    </label>
                </div>
                <button disabled={pending} className={btnPrimary}>{pending ? "กำลังบันทึก..." : props.submitLabel}</button>
            </div>
            {type !== "PRICE_CROSS" && (
                <p className="text-xs text-slate-500">
                    ประเมินจากแท่งรายวันที่ปิดแล้ววันละครั้งหลังตลาดปิด · เตือนได้แท่งละ 1 ครั้ง · กฎใหม่จะเริ่มเตือนตั้งแต่แท่งถัดไป
                    {type === "EMA_CROSS" ? " · EMA เร็ว = 1 คือใช้ราคาปิดเทียบกับ EMA ช้า" : ""}
                </p>
            )}
            <FormMessage state={state} />
        </form>
    );
}