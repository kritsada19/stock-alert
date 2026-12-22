export class HttpError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly retryAfterMs: number | null = null,
  ) {
    super(message);
    this.name = "HttpError";
  }
}

export interface RetryOptions {
  retries?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
  /** ถ้าต้องรอนานกว่านี้ให้โยน error แล้วปล่อยให้รอบถัดไปหรือ outbox จัดการ (เหมาะกับ serverless) */
  maxWaitMs?: number;
  sleep?: (ms: number) => Promise<void>;
  random?: () => number;
  fetchImpl?: typeof fetch;
  retryAfterFromBody?: (body: string) => number | null;
  label?: string;
}

export const defaultSleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export function parseRetryAfterHeader(v: string | null, nowMs: number): number | null {
  if (!v) return null;
  const sec = Number(v);
  if (Number.isFinite(sec)) return Math.max(0, sec * 1000);
  const t = Date.parse(v);
  return Number.isNaN(t) ? null : Math.max(0, t - nowMs);
}

/** exponential backoff + equal jitter */
export function backoffDelay(attempt: number, baseMs: number, maxMs: number, random: () => number): number {
  const exp = Math.min(maxMs, baseMs * 2 ** attempt);
  return Math.round(exp / 2 + random() * (exp / 2));
}

/** Telegram ส่ง {"parameters":{"retry_after":N}} เมื่อโดน 429 */
export function telegramRetryAfter(body: string): number | null {
  try {
    const s = JSON.parse(body)?.parameters?.retry_after;
    return typeof s === "number" ? s * 1000 : null;
  } catch {
    return null;
  }
}

const isRetryable = (status: number) => status === 429 || status >= 500;

export async function fetchJson<T>(url: string, init: RequestInit, opts: RetryOptions = {}): Promise<T> {
  const {
    retries = 4, baseDelayMs = 1000, maxDelayMs = 16_000, maxWaitMs = 20_000,
    sleep = defaultSleep, random = Math.random, fetchImpl = fetch, label = "request",
  } = opts;

  let lastErr: Error = new Error(`${label} ล้มเหลว`);
  for (let attempt = 0; attempt <= retries; attempt++) {
    let res: Response;
    try {
      res = await fetchImpl(url, init);
    } catch {
      // ไม่ส่ง error เดิมต่อ เพราะอาจมี URL ที่มี token ติดมา
      lastErr = new Error(`${label}: network error`);
      if (attempt === retries) break;
      await sleep(backoffDelay(attempt, baseDelayMs, maxDelayMs, random));
      continue;
    }

    const text = await res.text();
    if (res.ok) return (text ? JSON.parse(text) : null) as T;

    const retryAfterMs =
      parseRetryAfterHeader(res.headers.get("retry-after"), Date.now()) ??
      opts.retryAfterFromBody?.(text) ??
      null;
    const err = new HttpError(res.status, `${label}: HTTP ${res.status} ${text.slice(0, 200)}`, retryAfterMs);
    if (!isRetryable(res.status) || attempt === retries) throw err;

    const delay = retryAfterMs ?? backoffDelay(attempt, baseDelayMs, maxDelayMs, random);
    if (delay > maxWaitMs) throw err;
    lastErr = err;
    await sleep(delay);
  }
  throw lastErr;
}