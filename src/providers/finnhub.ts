import { z } from "zod";
import { fetchJson } from "../core/retry";
import { createRateLimiter } from "../core/rate-limiter";
import { parseTradingHourClose } from "../core/market-calendar";
import type { PriceProvider, Quote } from "./types";

const BASE = "https://finnhub.io/api/v1";

const QuoteSchema = z.object({
  c: z.number().nullable(),
  dp: z.number().nullable().optional(),
  h: z.number().nullable().optional(),
  l: z.number().nullable().optional(),
  pc: z.number().nullable().optional(),
  t: z.number().nullable().optional(),
});

const HolidaySchema = z.object({
  data: z.array(z.object({
    eventName: z.string(),
    atDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    tradingHour: z.string().optional().default(""),
  })),
});

export interface FinnhubHoliday { date: string; name: string; closeTimeEt: string | null }

export function createFinnhubClient(apiKey: string, opts: { maxPerMinute: number }) {
  // Finnhub ฟรี: 60/นาที และทุกแผนไม่เกิน 30/วินาที → ตั้งเผื่อไว้ที่ 50/นาที และ 25/วินาที
  const limiter = createRateLimiter([
    { max: opts.maxPerMinute, windowMs: 60_000 },
    { max: 25, windowMs: 1_000 },
  ]);
  let calls = 0;
  const countingFetch: typeof fetch = (input, init) => { calls++; return fetch(input, init); };

  async function get<S extends z.ZodTypeAny>(path: string, schema: S): Promise<z.infer<S>> {
    await limiter.acquire();
    const raw = await fetchJson<unknown>(
      `${BASE}${path}`,
      { headers: { "X-Finnhub-Token": apiKey } }, // ใส่ key ใน header เพื่อไม่ให้หลุดไปใน URL หรือ log
      { label: `finnhub ${path.split("?")[0]}`, fetchImpl: countingFetch },
    );
    return schema.parse(raw);
  }

  const client: PriceProvider & { getMarketHolidays(): Promise<FinnhubHoliday[]> } = {
    name: "finnhub",
    callCount: () => calls,
    async getQuote(symbol: string): Promise<Quote> {
      const q = await get(`/quote?symbol=${encodeURIComponent(symbol)}`, QuoteSchema);
      if (!q.c || q.c <= 0) throw new Error(`ไม่มีราคาของ ${symbol} (สัญลักษณ์ผิดหรือไม่มีข้อมูล)`);
      return {
        symbol, price: q.c, changePct: q.dp ?? null, high: q.h ?? null, low: q.l ?? null,
        prevClose: q.pc ?? null, at: q.t ? new Date(q.t * 1000) : new Date(),
      };
    },
    async getMarketHolidays() {
      const r = await get("/stock/market-holiday?exchange=US", HolidaySchema);
      return r.data.map((h) => ({ date: h.atDate, name: h.eventName, closeTimeEt: parseTradingHourClose(h.tradingHour) }));
    },
  };
  return client;
}