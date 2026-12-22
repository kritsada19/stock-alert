import { getEnv } from "../lib/env";
import { createFinnhubClient } from "./finnhub";
import { createMockProvider } from "./mock";
import type { PriceProvider } from "./types";

let finnhub: ReturnType<typeof createFinnhubClient> | undefined;

export function getFinnhub() {
  const env = getEnv();
  return (finnhub ??= createFinnhubClient(env.FINNHUB_API_KEY, { maxPerMinute: env.FINNHUB_MAX_PER_MINUTE }));
}

export function getPriceProvider(): PriceProvider {
  return getEnv().PRICE_PROVIDER === "mock" ? createMockProvider() : getFinnhub();
}