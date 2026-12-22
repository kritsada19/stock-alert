import { describe, it, expect, vi } from "vitest";
import { fetchJson, HttpError, telegramRetryAfter } from "./retry";

const res = (status: number, body: unknown = {}, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers });

function seq(...items: Array<Response | Error>) {
  let i = 0;
  return vi.fn(async () => {
    const r = items[i++];
    if (r instanceof Error) throw r;
    return r;
  }) as unknown as typeof fetch;
}

function setup(...items: Array<Response | Error>) {
  const sleeps: number[] = [];
  const opts = { fetchImpl: seq(...items), sleep: async (ms: number) => { sleeps.push(ms); }, random: () => 0.5 };
  return { sleeps, opts };
}

describe("fetchJson", () => {
  it("เคารพ Retry-After เมื่อโดน 429", async () => {
    const { sleeps, opts } = setup(res(429, {}, { "retry-after": "2" }), res(200, { ok: 1 }));
    await expect(fetchJson("https://x", {}, opts)).resolves.toEqual({ ok: 1 });
    expect(sleeps).toEqual([2000]);
  });

  it("อ่าน retry_after จาก body ของ Telegram", async () => {
    const { sleeps, opts } = setup(res(429, { ok: false, parameters: { retry_after: 3 } }), res(200, {}));
    await fetchJson("https://x", {}, { ...opts, retryAfterFromBody: telegramRetryAfter });
    expect(sleeps).toEqual([3000]);
  });

  it("5xx ใช้ exponential backoff", async () => {
    const { sleeps, opts } = setup(res(503), res(503), res(200, {}));
    await fetchJson("https://x", {}, opts);
    expect(sleeps).toEqual([750, 1500]);
  });

  it("network error แล้ว retry", async () => {
    const { sleeps, opts } = setup(new TypeError("fetch failed"), res(200, { ok: 1 }));
    await expect(fetchJson("https://x", {}, opts)).resolves.toEqual({ ok: 1 });
    expect(sleeps).toEqual([750]);
  });

  it("4xx อื่น ๆ ไม่ retry", async () => {
    const { sleeps, opts } = setup(res(400));
    await expect(fetchJson("https://x", {}, opts)).rejects.toMatchObject({ status: 400 });
    expect(sleeps).toEqual([]);
  });

  it("Retry-After นานเกิน maxWaitMs ให้โยน error ทันที", async () => {
    const { sleeps, opts } = setup(res(429, {}, { "retry-after": "120" }));
    await expect(fetchJson("https://x", {}, opts)).rejects.toBeInstanceOf(HttpError);
    expect(sleeps).toEqual([]);
  });

  it("retry ครบแล้วยังล้มเหลว", async () => {
    const { sleeps, opts } = setup(res(503), res(503), res(503));
    await expect(fetchJson("https://x", {}, { ...opts, retries: 2 })).rejects.toMatchObject({ status: 503 });
    expect(sleeps).toHaveLength(2);
  });
});