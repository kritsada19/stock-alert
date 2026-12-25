import { describe, it, expect } from "vitest";
import {
  createNewsMatcher,
  keywordListError,
  parseKeywordList,
} from "./news-filter";

const m = createNewsMatcher(
  ["AI", "earnings", "downgrad*", "price target", "งบการเงิน"],
  ["rumor"],
);

describe("createNewsMatcher", () => {
  it("คำอังกฤษต้องตรงทั้งคำ", () => {
    expect(m({ headline: "Company said it will expand" }).pass).toBe(false);
    expect(m({ headline: "OpenAI deal" }).pass).toBe(false);
    expect(m({ headline: "AI-powered chips" }).matched).toEqual(["AI"]);
  });
  it("ไม่สนตัวพิมพ์ และค้นในสรุปด้วย", () => {
    expect(
      m({ headline: "Q4 update", summary: "EARNINGS beat" }).matched,
    ).toEqual(["earnings"]);
  });
  it("* ท้ายคำ = ค้นคำขึ้นต้น", () => {
    expect(m({ headline: "Analyst downgrades stock" }).pass).toBe(true);
    expect(m({ headline: "Downgraded to sell" }).pass).toBe(true);
  });
  it("วลีหลายคำ (ช่องว่างกี่ตัวก็ได้)", () => {
    expect(m({ headline: "raises price  target to $250" }).matched).toEqual([
      "price target",
    ]);
  });
  it("ภาษาไทยค้นแบบ substring", () => {
    expect(m({ headline: "ประกาศงบการเงินไตรมาส 4" }).pass).toBe(true);
  });
  it("คำตัดออกมีผลเหนือกว่า", () => {
    expect(m({ headline: "Earnings rumor" })).toEqual({
      pass: false,
      matched: ["earnings"],
      excludedBy: ["rumor"],
    });
  });
  it("ไม่มีคีย์เวิร์ด = ไม่ผ่าน (16B)", () => {
    expect(createNewsMatcher([], [])({ headline: "anything" }).pass).toBe(
      false,
    );
  });
});

describe("parseKeywordList / keywordListError", () => {
  it("แยก ตัดช่องว่าง และตัดคำซ้ำ", () => {
    expect(parseKeywordList("  AI, earnings\nai\n\n price   target ")).toEqual([
      "AI",
      "earnings",
      "price target",
    ]);
  });
  it("ตรวจความถูกต้อง", () => {
    expect(keywordListError(["*"])).toContain("ก่อน *");
    expect(
      keywordListError(Array.from({ length: 31 }, (_, i) => `k${i}`)),
    ).toContain("ไม่เกิน");
    expect(keywordListError(["ok"])).toBeNull();
  });
});
