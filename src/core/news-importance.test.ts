import { describe, it, expect } from "vitest";
import {
  companyAliases,
  mentionsTicker,
  createImportanceFilter,
} from "./news-importance";

describe("news importance", () => {
  it("ตัดคำต่อท้ายชื่อบริษัท", () => {
    expect(companyAliases("Apple Inc")).toEqual(["Apple"]);
    expect(companyAliases("Meta Platforms Inc")).toEqual([
      "Meta Platforms",
      "Meta",
    ]);
    expect(companyAliases("Bank of America Corp")).toEqual(["Bank of America"]);
  });
  it("เจอชื่อหุ้นหรือชื่อบริษัทในหัวข้อข่าว", () => {
    expect(
      mentionsTicker("Apple's iPhone sales jump", "AAPL", "Apple Inc"),
    ).toBe(true);
    expect(mentionsTicker("Why $AAPL is rising", "AAPL", null)).toBe(true);
    expect(mentionsTicker("Pineapple prices rise", "AAPL", "Apple Inc")).toBe(
      false,
    );
    expect(mentionsTicker("5 stocks to buy now", "AAPL", "Apple Inc")).toBe(
      false,
    );
    expect(mentionsTicker("Ford (F) cuts outlook", "F", null)).toBe(true);
    expect(mentionsTicker("F is for failure", "F", null)).toBe(false);
  });
  it("กรองแหล่งข่าวและต้องผ่านทั้ง 2 เงื่อนไข", () => {
    const f = createImportanceFilter({
      mentionOnly: true,
      sources: ["Reuters", "Market Watch"],
    });
    const t = { symbol: "AAPL", name: "Apple Inc" };
    expect(
      f({ headline: "Apple beats estimates", source: "MarketWatch" }, t),
    ).toBe(true);
    expect(
      f({ headline: "Apple beats estimates", source: "Benzinga" }, t),
    ).toBe(false);
    expect(f({ headline: "Markets close higher", source: "Reuters" }, t)).toBe(
      false,
    );
  });
  it("ไม่ใส่แหล่งข่าว = ไม่กรองแหล่ง", () => {
    const f = createImportanceFilter({ mentionOnly: false, sources: [] });
    expect(f({ headline: "anything", source: null }, { symbol: "AAPL" })).toBe(
      true,
    );
  });
});
