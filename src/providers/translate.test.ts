import { describe, it, expect } from "vitest";
import { parseGtxResponse } from "./translate";

describe("parseGtxResponse", () => {
  it("ต่อข้อความหลายท่อนเข้าด้วยกัน", () => {
    expect(
      parseGtxResponse([
        [
          ["แอปเปิลรายงาน ", "Apple reports "],
          ["กำไรสูงขึ้น", "higher profit"],
        ],
        null,
        "en",
      ]),
    ).toBe("แอปเปิลรายงาน กำไรสูงขึ้น");
  });
  it("รูปแบบผิดต้อง throw", () => {
    expect(() => parseGtxResponse({})).toThrow();
  });
});
