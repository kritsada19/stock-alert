import { describe, it, expect } from "vitest";
import { fmtMinuteOfDay, formatNewsMessage, telegramHtmlToText } from "./format";

describe("format", () => {
  it("telegramHtmlToText", () => {
    expect(telegramHtmlToText("<b>A&amp;B</b> &lt;x&gt;")).toBe("A&B <x>");
  });
  it("fmtMinuteOfDay", () => {
    expect(fmtMinuteOfDay(780)).toBe("13:00");
  });
});

describe("formatNewsMessage", () => {
  it("escape และใส่ลิงก์", () => {
    const msg = formatNewsMessage({
      symbols: ["AAPL", "MSFT"],
      headline: "A <b> & B",
      summary: "x".repeat(600),
      url: 'https://e.com/?q="1"',
      source: "Reuters",
      publishedAt: new Date("2026-12-22T15:35:00Z"),
      keywords: ["AI"],
    });
    expect(msg).toContain("<b>AAPL · MSFT</b> | Reuters");
    expect(msg).toContain(
      '<a href="https://e.com/?q=&quot;1&quot;">A &lt;b&gt; &amp; B</a>',
    );
    expect(msg).toContain("…");
    expect(msg).toContain("คีย์เวิร์ด: AI");
  });
  it("URL ที่ไม่ใช่ http ไม่ทำเป็นลิงก์", () => {
    const msg = formatNewsMessage({
      symbols: ["AAPL"],
      headline: "H",
      url: "javascript:alert(1)",
      publishedAt: new Date(),
      keywords: [],
    });
    expect(msg).not.toContain("<a ");
  });
});
