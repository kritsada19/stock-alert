import { describe, it, expect } from "vitest";
import { fmtMinuteOfDay, telegramHtmlToText } from "./format";

describe("format", () => {
  it("telegramHtmlToText", () => {
    expect(telegramHtmlToText("<b>A&amp;B</b> &lt;x&gt;")).toBe("A&B <x>");
  });
  it("fmtMinuteOfDay", () => {
    expect(fmtMinuteOfDay(780)).toBe("13:00");
  });
});
