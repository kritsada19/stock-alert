import { describe, it, expect, vi } from "vitest";
import { createTwelveDataClient } from "./twelvedata";

const mockFetch = (body: unknown, status = 200) =>
  vi.fn(
    async (_url: unknown, _init?: unknown) =>
      new Response(JSON.stringify(body), { status }),
  );
const meta = {
  symbol: "AAPL",
  interval: "1day",
  exchange: "NASDAQ",
  exchange_timezone: "America/New_York",
};
const client = (f: ReturnType<typeof mockFetch>) =>
  createTwelveDataClient("secret", {
    maxPerMinute: 8,
    fetchImpl: f as unknown as typeof fetch,
  });

describe("twelvedata getDailyBars", () => {
  it("เรียงจากเก่าไปใหม่และแปลงตัวเลข", async () => {
    const td = client(
      mockFetch({
        status: "ok",
        meta,
        values: [
          {
            datetime: "2026-12-22",
            open: "2",
            high: "3",
            low: "1",
            close: "2.5",
            volume: "100",
          },
          {
            datetime: "2026-12-21",
            open: "1",
            high: "2",
            low: "0.5",
            close: "1.5",
            volume: "50",
          },
        ],
      }),
    );
    const bars = await td.getDailyBars("AAPL", 2);
    expect(bars.map((b) => b.date)).toEqual(["2026-12-21", "2026-12-22"]);
    expect(bars[1]).toMatchObject({ close: 2.5, volume: 100 });
    expect(td.callCount()).toBe(1);
  });

  it("error ใน body (HTTP 200) กลายเป็น HttpError", async () => {
    const td = client(
      mockFetch({
        status: "error",
        code: 429,
        message: "run out of API credits",
      }),
    );
    await expect(td.getDailyBars("AAPL", 2)).rejects.toMatchObject({
      status: 429,
    });
  });

  it("ไม่ใช่ตลาดสหรัฐ → throw", async () => {
    const td = client(
      mockFetch({
        status: "ok",
        meta: { ...meta, exchange_timezone: "Europe/London" },
        values: [],
      }),
    );
    await expect(td.getDailyBars("AAPL", 2)).rejects.toThrow(
      "ไม่ใช่หุ้นตลาดสหรัฐ",
    );
  });

  it("ส่ง key ทาง header ไม่ใส่ใน URL", async () => {
    const f = mockFetch({ status: "ok", meta, values: [] });
    await client(f).getDailyBars("AAPL", 1);
    const [url, init] = f.mock.calls[0];
    expect(String(url)).not.toContain("secret");
    expect((init as RequestInit).headers).toMatchObject({
      Authorization: "apikey secret",
    });
  });
});
