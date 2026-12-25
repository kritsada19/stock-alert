import { describe, it, expect, vi } from "vitest";
import { createFinnhubClient } from "./finnhub";

describe("finnhub getCompanyNews", () => {
  it("แปลงข้อมูล ข้ามรายการที่ไม่ครบ และส่ง key ทาง header", async () => {
    const f = vi.fn(
      async (_u: unknown, _i?: unknown) =>
        new Response(
          JSON.stringify([
            {
              id: 123,
              datetime: 1766417700,
              headline: "Apple beats",
              summary: "s",
              url: "https://x.com/a",
              source: "Reuters",
              related: "AAPL",
            },
            {
              id: 124,
              datetime: 1766417800,
              headline: "",
              url: "https://x.com/b",
            },
          ]),
          { status: 200 },
        ),
    );
    const fh = createFinnhubClient("secret", {
      maxPerMinute: 50,
      fetchImpl: f as unknown as typeof fetch,
    });
    const news = await fh.getCompanyNews("AAPL", "2026-12-20", "2026-12-22");
    expect(news).toHaveLength(1);
    expect(news[0]).toMatchObject({
      externalId: "123",
      headline: "Apple beats",
      source: "Reuters",
    });
    expect(news[0].publishedAt.getTime()).toBe(1766417700 * 1000);
    const [url, init] = f.mock.calls[0];
    expect(String(url)).toContain(
      "/company-news?symbol=AAPL&from=2026-12-20&to=2026-12-22",
    );
    expect(String(url)).not.toContain("secret");
    expect((init as RequestInit).headers).toMatchObject({
      "X-Finnhub-Token": "secret",
    });
  });
});
