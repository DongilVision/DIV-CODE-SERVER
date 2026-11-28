import { describe, expect, it } from "vitest";
import { normalizePublicUrl } from "@/domain/public-url";
import { publicUrlSchema } from "@/domain/schemas";

describe("대표 URL", () => {
  it("http:// 없이 써도 되고, 경로 · 끝 / 는 버린다", () => {
    expect(normalizePublicUrl("div.iptime.org:9000")).toBe("http://div.iptime.org:9000");
    expect(normalizePublicUrl(" https://code.example.com/login/ ")).toBe("https://code.example.com");
    expect(normalizePublicUrl("http://192.168.2.51:9000/")).toBe("http://192.168.2.51:9000");
  });
  it("http(s) 가 아니거나 계정이 들어 있으면 거절", () => {
    expect(normalizePublicUrl("ftp://x.com")).toBeNull();
    expect(normalizePublicUrl("http://u:p@x.com")).toBeNull();
    expect(normalizePublicUrl("")).toBeNull();
  });
  it("빈 값은 null(지우기), 잘못된 값은 오류", () => {
    expect(publicUrlSchema.parse({ url: "  " }).url).toBeNull();
    expect(publicUrlSchema.parse({ url: "div.iptime.org:9000" }).url).toBe("http://div.iptime.org:9000");
    expect(() => publicUrlSchema.parse({ url: "http://exa mple" })).toThrow("대표 URL");
  });
});
