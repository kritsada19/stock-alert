import { createHash } from "node:crypto";

const TRACKING = /^(utm_.*|fbclid|gclid|mc_cid|mc_eid|ref|cmpid)$/i;

/** ทำ URL ให้เป็นรูปแบบเดียวกันก่อน hash (ตัด tracking params, fragment และ / ท้าย path) */
export function normalizeUrl(raw: string): string {
  const s = raw.trim();
  let u: URL;
  try {
    u = new URL(s);
  } catch {
    return s;
  }
  u.hash = "";
  for (const k of [...u.searchParams.keys()])
    if (TRACKING.test(k)) u.searchParams.delete(k);
  u.searchParams.sort();
  if ([...u.searchParams].length === 0) u.search = "";
  if (u.pathname.length > 1) u.pathname = u.pathname.replace(/\/+$/, "") || "/";
  return u.toString();
}

export const urlHash = (raw: string) =>
  createHash("sha256").update(normalizeUrl(raw)).digest("hex").slice(0, 32);

export function isHttpUrl(s: string): boolean {
  try {
    const u = new URL(s);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}
