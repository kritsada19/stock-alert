import { describe, it, expect } from "vitest";
import { hashPassword, safeEqualString, verifyPassword } from "./password";

const FAST = { N: 1024, r: 8, p: 1 };

describe("password", () => {
  it("hash แล้ว verify ได้ และรูปแบบไม่มี $", async () => {
    const h = await hashPassword("correct horse battery", FAST);
    expect(h).toMatch(/^scrypt:1024:8:1:[\w-]+:[\w-]+$/);
    expect(await verifyPassword("correct horse battery", h)).toBe(true);
  });

  it("รหัสผิดหรือ hash ถูกแก้ → false", async () => {
    const h = await hashPassword("correct horse battery", FAST);
    expect(await verifyPassword("wrong", h)).toBe(false);
    expect(
      await verifyPassword("correct horse battery", h.slice(0, -2) + "AA"),
    ).toBe(false);
  });

  it("hash รูปแบบผิด → false ไม่ throw", async () => {
    for (const bad of [
      "",
      "bcrypt:x",
      "scrypt:1000:8:1:AAAA:BBBB",
      "scrypt:1024:8:1:short:BBBB",
    ]) {
      expect(await verifyPassword("x", bad)).toBe(false);
    }
  });

  it("safeEqualString", () => {
    expect(safeEqualString("admin", "admin")).toBe(true);
    expect(safeEqualString("admin", "admin2")).toBe(false);
  });
});
