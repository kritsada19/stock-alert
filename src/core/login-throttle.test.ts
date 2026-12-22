import { describe, it, expect } from "vitest";
import { isLoginBlocked } from "./login-throttle";

describe("isLoginBlocked", () => {
  it("บล็อกเมื่อผิดครบ 5 ครั้งต่อ IP หรือ 20 ครั้งรวม", () => {
    expect(isLoginBlocked({ ipFailures: 4, globalFailures: 4 })).toBe(false);
    expect(isLoginBlocked({ ipFailures: 5, globalFailures: 5 })).toBe(true);
    expect(isLoginBlocked({ ipFailures: 0, globalFailures: 20 })).toBe(true);
  });
});
