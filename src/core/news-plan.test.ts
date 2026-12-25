import { describe, it, expect } from "vitest";
import { planNewsSend } from "./news-plan";

const now = new Date("2026-12-22T15:00:00Z");
const DAY = 24 * 3_600_000;
const row = (
  id: string,
  urlHash: string,
  symbol: string,
  hoursAgo: number,
  kw = ["earnings"],
) => ({
  id,
  urlHash,
  symbol,
  publishedAt: new Date(now.getTime() - hoursAgo * 3_600_000),
  matchedKeywords: kw,
  attempts: 0,
});

describe("planNewsSend", () => {
  it("ข่าวเดียวกันหลายหุ้นรวมเป็นข้อความเดียว และส่งข่าวเก่าก่อน", () => {
    const p = planNewsSend(
      [
        row("1", "A", "MSFT", 1, ["AI"]),
        row("2", "A", "AAPL", 1, ["ai", "earnings"]),
        row("3", "B", "AAPL", 2),
      ],
      new Set(),
      now,
      DAY,
      10,
    );
    expect(p.groups.map((g) => g.urlHash)).toEqual(["B", "A"]);
    expect(p.groups[1].symbols).toEqual(["AAPL", "MSFT"]);
    expect(p.groups[1].keywords).toEqual(["AI", "earnings"]);
  });
  it("ข้ามข่าวที่ส่งแล้วในหุ้นอื่น และข่าวที่เก่าเกิน", () => {
    const p = planNewsSend(
      [row("1", "A", "AAPL", 1), row("2", "C", "AAPL", 30)],
      new Set(["A"]),
      now,
      DAY,
      10,
    );
    expect(p).toMatchObject({
      groups: [],
      duplicateIds: ["1"],
      staleIds: ["2"],
    });
  });
  it("จำกัดจำนวนต่อรอบ", () => {
    const p = planNewsSend(
      [
        row("1", "A", "AAPL", 3),
        row("2", "B", "AAPL", 2),
        row("3", "C", "AAPL", 1),
      ],
      new Set(),
      now,
      DAY,
      2,
    );
    expect(p.groups.map((g) => g.primary.id)).toEqual(["1", "2"]);
  });
});
