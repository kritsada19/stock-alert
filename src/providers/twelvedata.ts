import { z } from "zod";
import { fetchJson, HttpError } from "../core/retry";
import { createRateLimiter } from "../core/rate-limiter";

const BASE = "https://api.twelvedata.com";
const num = z.coerce.number().finite();

// Twelve Data อาจตอบ HTTP 200 แต่มี {"status":"error","code":429,...} ใน body
const ErrorBody = z.object({
  status: z.literal("error"),
  code: z.coerce.number().optional(),
  message: z.string().optional(),
});
const SeriesBody = z.object({
  status: z.literal("ok"),
  meta: z
    .object({
      symbol: z.string(),
      exchange: z.string().optional(),
      exchange_timezone: z.string().optional(),
    })
    .passthrough(),
  values: z
    .array(
      z.object({
        datetime: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        open: num,
        high: num,
        low: num,
        close: num,
        volume: num.optional(),
      }),
    )
    .default([]),
});

export interface DailyBarDto {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export function createTwelveDataClient(
  apiKey: string,
  opts: { maxPerMinute: number; fetchImpl?: typeof fetch },
) {
  const limiter = createRateLimiter([
    { max: opts.maxPerMinute, windowMs: 60_000 },
  ]);
  const baseFetch = opts.fetchImpl ?? fetch;
  let calls = 0;
  const countingFetch: typeof fetch = (input, init) => {
    calls++;
    return baseFetch(input, init);
  };

  return {
    name: "twelvedata" as const,
    callCount: () => calls,
    async getDailyBars(
      symbol: string,
      outputsize: number,
    ): Promise<DailyBarDto[]> {
      await limiter.acquire();
      const qs = new URLSearchParams({
        symbol,
        interval: "1day",
        outputsize: String(outputsize),
      });
      const raw = await fetchJson<unknown>(
        `${BASE}/time_series?${qs}`,
        { headers: { Authorization: `apikey ${apiKey}` } },
        {
          label: "twelvedata time_series",
          fetchImpl: countingFetch,
          retries: 2,
          maxWaitMs: 5_000,
        },
      );
      const err = ErrorBody.safeParse(raw);
      if (err.success) {
        throw new HttpError(
          err.data.code ?? 500,
          `twelvedata ${symbol}: ${err.data.code ?? ""} ${err.data.message ?? ""}`
            .trim()
            .slice(0, 300),
        );
      }
      const body = SeriesBody.parse(raw);
      const tz = body.meta.exchange_timezone;
      if (tz && tz !== "America/New_York")
        throw new Error(
          `${symbol} ไม่ใช่หุ้นตลาดสหรัฐ (${body.meta.exchange ?? "?"}, ${tz})`,
        );

      const byDate = new Map<string, DailyBarDto>();
      for (const v of body.values) {
        byDate.set(v.datetime, {
          date: v.datetime,
          open: v.open,
          high: v.high,
          low: v.low,
          close: v.close,
          volume: Math.round(v.volume ?? 0),
        });
      }
      return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
    },
  };
}
