import type { z } from "zod";

export type ActionState = { ok: boolean; message: string } | null;
export const done = (message: string): ActionState => ({ ok: true, message });
export const fail = (message: string): ActionState => ({ ok: false, message });
export const zodMessage = (e: z.ZodError) =>
  e.issues.map((i) => i.message).join(" · ");
