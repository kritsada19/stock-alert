import { readFile } from "node:fs/promises";
import type { PriceProvider } from "./types";

/** อ่านราคาจาก .mock/prices.json เช่น {"AAPL": 201.5} ใช้ทดสอบนอกเวลาตลาด */
export function createMockProvider(file = ".mock/prices.json"): PriceProvider {
  return {
    name: "mock",
    callCount: () => 0,
    async getQuote(symbol) {
      const data = JSON.parse(await readFile(file, "utf8")) as Record<string, number>;
      const price = data[symbol];
      if (typeof price !== "number") throw new Error(`ไม่มีราคา mock ของ ${symbol} ใน ${file}`);
      return { symbol, price, changePct: null, high: null, low: null, prevClose: null, at: new Date() };
    },
  };
}