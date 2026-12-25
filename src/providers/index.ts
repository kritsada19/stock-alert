import { getEnv } from "../lib/env";
import { createFinnhubClient } from "./finnhub";
import { createMockProvider } from "./mock";
import { createTwelveDataClient } from "./twelvedata";
import type { PriceProvider } from "./types";

let finnhub: ReturnType<typeof createFinnhubClient> | undefined;

export function getFinnhub() {
  const env = getEnv();
  if (!env.FINNHUB_API_KEY) throw new Error("ยังไม่ได้ตั้ง FINNHUB_API_KEY");
  return (finnhub ??= createFinnhubClient(env.FINNHUB_API_KEY, {
    maxPerMinute: env.FINNHUB_MAX_PER_MINUTE,
  }));
}

export function getPriceProvider(): PriceProvider {
  return getEnv().PRICE_PROVIDER === "mock"
    ? createMockProvider()
    : getFinnhub();
}

let twelve: ReturnType<typeof createTwelveDataClient> | undefined;

export function getTwelveData() {
  const env = getEnv();
  if (!env.TWELVEDATA_API_KEY)
    throw new Error("ยังไม่ได้ตั้ง TWELVEDATA_API_KEY");
  return (twelve ??= createTwelveDataClient(env.TWELVEDATA_API_KEY, {
    maxPerMinute: env.TWELVEDATA_MAX_PER_MINUTE,
  }));
}
