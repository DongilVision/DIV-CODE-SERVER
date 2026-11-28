import { describe, expect, it } from "vitest";
import { isExternalHost, normalizeBase, rewriteUrl, type UrlRewriteRule } from "@/domain/url-rewrite";

const rules: UrlRewriteRule[] = [
  { internalBase: "http://192.168.0.10:3000", externalBase: "https://code.dongilvision.com:8443", enabled: true },
  { internalBase: "http://192.168.0.20/note", externalBase: "https://dv.example.com:9000/note", enabled: true },
  { internalBase: "http://192.168.0.20", externalBase: "https://dv.example.com:9000", enabled: true },
  { internalBase: "http://10.0.0.5", externalBase: "https://off.example.com", enabled: false },
];

describe("URL 대치", () => {
  it("기준 주소 정규화", () => {
    expect(normalizeBase("HTTP://192.168.0.10:3000/")).toBe("http://192.168.0.10:3000");
    expect(normalizeBase("https://a.com/x/?q=1#h")).toBe("https://a.com/x");
    expect(normalizeBase("ftp://a.com")).toBeNull();
    expect(normalizeBase("not a url")).toBeNull();
    expect(normalizeBase("https://user:pw@a.com")).toBeNull();
  });

  it("내부 → 외부, 경로·쿼리 유지", () => {
    expect(rewriteUrl("http://192.168.0.10:3000/projects/P26042?tab=a", rules, "external")).toBe(
      "https://code.dongilvision.com:8443/projects/P26042?tab=a",
    );
    expect(rewriteUrl("http://192.168.0.10:3000", rules, "external")).toBe("https://code.dongilvision.com:8443");
  });

  it("외부 → 내부", () => {
    expect(rewriteUrl("https://code.dongilvision.com:8443/login", rules, "internal")).toBe("http://192.168.0.10:3000/login");
  });

  it("가장 구체적인 규칙 우선, 경계가 아닌 접두어는 무시", () => {
    expect(rewriteUrl("http://192.168.0.20/note/1", rules, "external")).toBe("https://dv.example.com:9000/note/1");
    expect(rewriteUrl("http://192.168.0.20/cost", rules, "external")).toBe("https://dv.example.com:9000/cost");
    expect(rewriteUrl("http://192.168.0.10:30001/x", rules, "external")).toBe("http://192.168.0.10:30001/x");
  });

  it("중단한 규칙과 맞지 않는 주소는 그대로", () => {
    expect(rewriteUrl("http://10.0.0.5/a", rules, "external")).toBe("http://10.0.0.5/a");
    expect(rewriteUrl("https://github.com/DongilVision", rules, "external")).toBe("https://github.com/DongilVision");
  });

  it("외부 접속 판별", () => {
    expect(isExternalHost("code.dongilvision.com:8443", rules)).toBe(true);
    expect(isExternalHost("192.168.0.10:3000", rules)).toBe(false);
    expect(isExternalHost("off.example.com", rules)).toBe(false);
  });
});
