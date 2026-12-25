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
  data: z.array(
    z.object({
      eventName: z.string(),
      atDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      tradingHour: z.string().optional().default(""),
    }),
  ),
});

const NewsItemSchema = z.object({
  id: z.union([z.number(), z.string()]),
  datetime: z.number().positive(),
  headline: z.string().trim().min(1),
  summary: z.string().nullish(),
  url: z.string().trim().min(1),
  source: z.string().nullish(),
  related: z.string().nullish(),
});

export interface FinnhubHoliday {
  date: string;
  name: string;
  closeTimeEt: string | null;
}
export interface NewsDto {
  externalId: string;
  publishedAt: Date;
  headline: string;
  summary: string;
  url: string;
  source: string;
  related: string;
}

export function createFinnhubClient(
  apiKey: string,
  opts: { maxPerMinute: number; fetchImpl?: typeof fetch },
) {
  // Finnhub ฟรี: 60/นาที และไม่เกิน 30/วินาที จึงตั้งเผื่อไว้
  const limiter = createRateLimiter([
    { max: opts.maxPerMinute, windowMs: 60_000 },
    { max: 25, windowMs: 1_000 },
  ]);
  const baseFetch = opts.fetchImpl ?? fetch;
  let calls = 0;
  const countingFetch: typeof fetch = (input, init) => {
    calls++;
    return baseFetch(input, init);
  };

  async function get<S extends z.ZodTypeAny>(
    path: string,
    schema: S,
  ): Promise<z.infer<S>> {
    await limiter.acquire();
    const raw = await fetchJson<unknown>(
      `${BASE}${path}`,
      { headers: { "X-Finnhub-Token": apiKey } },
      { label: `finnhub ${path.split("?")[0]}`, fetchImpl: countingFetch },
    );
    return schema.parse(raw);
  }

  const client: PriceProvider & {
    getMarketHolidays(): Promise<FinnhubHoliday[]>;
    getCompanyNews(
      symbol: string,
      from: string,
      to: string,
    ): Promise<NewsDto[]>;
  } = {
    name: "finnhub",
    callCount: () => calls,
    async getQuote(symbol: string): Promise<Quote> {
      const q = await get(
        `/quote?symbol=${encodeURIComponent(symbol)}`,
        QuoteSchema,
      );
      if (!q.c || q.c <= 0)
        throw new Error(`ไม่มีราคาของ ${symbol} (สัญลักษณ์ผิดหรือไม่มีข้อมูล)`);
      return {
        symbol,
        price: q.c,
        changePct: q.dp ?? null,
        high: q.h ?? null,
        low: q.l ?? null,
        prevClose: q.pc ?? null,
        at: q.t ? new Date(q.t * 1000) : new Date(),
      };
    },
    async getMarketHolidays() {
      const r = await get("/stock/market-holiday?exchange=US", HolidaySchema);
      return r.data.map((h) => ({
        date: h.atDate,
        name: h.eventName,
        closeTimeEt: parseTradingHourClose(h.tradingHour),
      }));
    },
    async getCompanyNews(symbol, from, to) {
      const qs = new URLSearchParams({ symbol, from, to });
      const raw = await get(`/company-news?${qs}`, z.array(z.unknown()));
      const out: NewsDto[] = [];
      for (const r of raw) {
        const p = NewsItemSchema.safeParse(r);
        if (!p.success) continue; // ข้ามรายการที่ข้อมูลไม่ครบ
        out.push({
          externalId: String(p.data.id),
          publishedAt: new Date(p.data.datetime * 1000),
          headline: p.data.headline,
          summary: p.data.summary ?? "",
          url: p.data.url,
          source: p.data.source ?? "",
          related: p.data.related ?? "",
        });
      }
      return out;
    },
  };
  return client;
}
