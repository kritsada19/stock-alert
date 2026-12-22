import type { ReactNode } from "react";

export type Tone = "green" | "slate" | "amber" | "red" | "blue";
const TONE: Record<Tone, string> = {
    green: "bg-green-100 text-green-800", slate: "bg-slate-100 text-slate-700",
    amber: "bg-amber-100 text-amber-800", red: "bg-red-100 text-red-800", blue: "bg-blue-100 text-blue-800",
};

const btn = "rounded-md px-3 py-1.5 text-sm font-medium disabled:opacity-50";
export const btnPrimary = `${btn} bg-blue-600 text-white hover:bg-blue-700`;
export const btnGhost = `${btn} border border-slate-300 bg-white hover:bg-slate-100`;
export const btnDanger = `${btn} border border-red-300 bg-white text-red-700 hover:bg-red-50`;
export const input = "rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm";

export function Badge({ tone, children }: { tone: Tone; children: ReactNode }) {
    return <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${TONE[tone]}`}>{children}</span>;
}

export function Card({ title, actions, children }: { title?: ReactNode; actions?: ReactNode; children: ReactNode }) {
    return (
        <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
            {(title || actions) && (
                <div className="mb-3 flex items-center gap-2">
                    <h2 className="font-semibold">{title}</h2>
                    <div className="ml-auto">{actions}</div>
                </div>
            )}
            {children}
        </section>
    );
}