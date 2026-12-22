"use client";

import { startTransition, useActionState, useEffect, useRef, type FormEvent, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import type { ActionState } from "@/lib/action-state";

type FormActionFn = (prev: ActionState, fd: FormData) => Promise<ActionState>;

/** ไม่ให้ React ล้างฟอร์มเมื่อ validate ไม่ผ่าน และล้างให้เมื่อสำเร็จ (ถ้าต้องการ) */
export function useFormAction(action: FormActionFn, opts: { resetOnSuccess?: boolean } = {}) {
    const [state, formAction, pending] = useActionState<ActionState, FormData>(action, null);
    const ref = useRef<HTMLFormElement>(null);
    const reset = opts.resetOnSuccess ?? false;
    useEffect(() => {
        if (reset && state?.ok) ref.current?.reset();
    }, [state, reset]);
    function onSubmit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => formAction(fd));
    }
    return { state, pending, ref, onSubmit };
}

export function FormMessage({ state }: { state: ActionState }) {
    if (!state) return null;
    return <p role="status" className={`text-sm ${state.ok ? "text-green-700" : "text-red-600"}`}>{state.message}</p>;
}

export function SubmitButton({ children, className, pendingText = "..." }: { children: ReactNode; className?: string; pendingText?: string }) {
    const { pending } = useFormStatus();
    return <button type="submit" disabled={pending} className={className}>{pending ? pendingText : children}</button>;
}

export function ConfirmButton({ children, className, message }: { children: ReactNode; className?: string; message: string }) {
    const { pending } = useFormStatus();
    return (
        <button type="submit" disabled={pending} className={className}
            onClick={(e) => { if (!window.confirm(message)) e.preventDefault(); }}>
            {children}
        </button>
    );
}

export function ActionButton({ action, label, className }: { action: FormActionFn; label: string; className?: string }) {
    const [state, run, pending] = useActionState<ActionState, FormData>(action, null);
    return (
        <form action={run} className="inline-flex flex-wrap items-center gap-2">
            <button disabled={pending} className={className}>{pending ? "กำลังทำงาน..." : label}</button>
            <FormMessage state={state} />
        </form>
    );
}