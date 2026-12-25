import { describe, it, expect } from "vitest";
import { isHttpUrl, normalizeUrl, urlHash } from "./url";

describe("url", () => {
  it("normalizeUrl", () => {
    expect(
      normalizeUrl("https://Example.com/a/?utm_source=x&b=2&a=1#frag"),
    ).toBe("https://example.com/a?a=1&b=2");
    expect(normalizeUrl("https://example.com/x?utm_medium=y")).toBe(
      "https://example.com/x",
    );
  });
  it("URL ที่ต่างแค่ tracking หรือลำดับ params ได้ hash เดียวกัน", () => {
    expect(urlHash("https://example.com/a?b=2&a=1")).toBe(
      urlHash("https://EXAMPLE.com/a/?a=1&b=2&utm_campaign=z"),
    );
    expect(urlHash("https://example.com/a")).toHaveLength(32);
  });
  it("isHttpUrl", () => {
    expect(isHttpUrl("https://x.com")).toBe(true);
    expect(isHttpUrl("javascript:alert(1)")).toBe(false);
    expect(isHttpUrl("not a url")).toBe(false);
  });
});
