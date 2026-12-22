import { describe, it, expect } from "vitest";
import { getMarketSession, nyParts, parseTradingHourClose } from "./market-calendar";

const at = (iso: string) => new Date(iso);
const EARLY = { name: "Christmas Eve", closeTimeEt: "13:00" };
const XMAS = { name: "Christmas Day", closeTimeEt: null };

describe("nyParts", () => {
  it("ใช้วันที่ตามนิวยอร์ก ไม่ใช่ UTC", () => {
    expect(nyParts(at("2026-12-23T03:00:00Z"))).toMatchObject({ date: "2026-12-22", minuteOfDay: 22 * 60 });
  });
});

describe("getMarketSession", () => {
  it("ฤดูหนาว (EST): เปิด 09:30 ET = 14:30 UTC", () => {
    expect(getMarketSession(at("2026-12-22T14:29:00Z"), null).isOpen).toBe(false);
    expect(getMarketSession(at("2026-12-22T14:30:00Z"), null).isOpen).toBe(true);
  });

  it("ฤดูร้อน (EDT): เปิด 13:30 UTC และนาทีปิดยังอยู่ในรอบ poll", () => {
    expect(getMarketSession(at("2026-07-14T13:30:00Z"), null).isOpen).toBe(true);
    const close = getMarketSession(at("2026-07-14T20:00:00Z"), null);
    expect(close.isOpen).toBe(false);
    expect(close.inPollWindow).toBe(true);
    expect(getMarketSession(at("2026-07-14T20:05:00Z"), null).inPollWindow).toBe(false);
  });

  it("เปลี่ยนเป็น DST (8 มี.ค. 2026)", () => {
    expect(getMarketSession(at("2026-03-06T13:30:00Z"), null).reason).toBe("pre-open"); // ศุกร์ 08:30 EST
    expect(getMarketSession(at("2026-03-09T13:30:00Z"), null).isOpen).toBe(true);       // จันทร์ 09:30 EDT
  });

  it("ออกจาก DST (1 พ.ย. 2026)", () => {
    expect(getMarketSession(at("2026-10-30T13:30:00Z"), null).isOpen).toBe(true);        // ศุกร์ 09:30 EDT
    expect(getMarketSession(at("2026-11-02T13:30:00Z"), null).reason).toBe("pre-open");  // จันทร์ 08:30 EST
  });

  it("เสาร์อาทิตย์ปิด", () => {
    expect(getMarketSession(at("2026-12-26T15:00:00Z"), null).reason).toBe("weekend");
  });

  it("วันหยุดเต็มวัน", () => {
    const s = getMarketSession(at("2026-12-25T15:00:00Z"), XMAS);
    expect(s).toMatchObject({ reason: "holiday", isTradingDay: false, inPollWindow: false });
  });

  it("วันปิดเร็ว 13:00 ET", () => {
    expect(getMarketSession(at("2026-12-24T17:59:00Z"), EARLY).isOpen).toBe(true);
    const atClose = getMarketSession(at("2026-12-24T18:00:00Z"), EARLY);
    expect(atClose).toMatchObject({ isOpen: false, inPollWindow: true, closeMin: 13 * 60 });
    expect(getMarketSession(at("2026-12-24T18:05:00Z"), EARLY).inPollWindow).toBe(false);
  });
});

describe("parseTradingHourClose", () => {
  it("แยกเวลาปิดจาก tradingHour ของ Finnhub", () => {
    expect(parseTradingHourClose("09:30-13:00")).toBe("13:00");
    expect(parseTradingHourClose("")).toBeNull();
    expect(parseTradingHourClose("closed")).toBeNull();
  });
});