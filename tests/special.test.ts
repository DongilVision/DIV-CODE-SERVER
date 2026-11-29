import { describe, expect, it } from "vitest";
import { isSpecialUser, SPECIAL_PATHS } from "@/domain/special";

describe("특수 메뉴", () => {
  it("전재영만", () => {
    expect(isSpecialUser("E26001")).toBe(true);
    expect(isSpecialUser("e26001")).toBe(true);
    expect(isSpecialUser("T8001")).toBe(false);
    expect(isSpecialUser(null)).toBe(false);
  });
  it("메모카드 화면 · API 가 특수 경로", () => {
    const hit = (p: string) => SPECIAL_PATHS.some((r) => r.test(p));
    for (const p of ["/memos", "/memos/", "/api/memos", "/api/memos/3", "/api/memos/order"]) expect(hit(p)).toBe(true);
    for (const p of ["/memosx", "/", "/api/projects"]) expect(hit(p)).toBe(false);
  });
});
