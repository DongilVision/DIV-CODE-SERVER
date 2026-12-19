import { describe, expect, it } from "vitest";
import {
  CodeRuleError,
  currentYearKST,
  formatCustomerCode,
  formatDerivedCode,
  formatProjectCode,
  indexToSuffix,
  nextFreeSuffix,
  parseDerivedCode,
  parseProjectCode,
  suffixToIndex,
} from "@/domain/codes";

describe("고객사 코드", () => {
  it("C + 4자리", () => {
    expect(formatCustomerCode(1)).toBe("C0001");
    expect(formatCustomerCode(123)).toBe("C0123");
    expect(formatCustomerCode(9999)).toBe("C9999");
  });
  it("범위를 벗어나면 오류", () => {
    expect(() => formatCustomerCode(0)).toThrow(CodeRuleError);
    expect(() => formatCustomerCode(10000)).toThrow(CodeRuleError);
  });
});

describe("프로젝트 코드 PYYSS", () => {
  it("연도 2자리 + 일련번호 3자리", () => {
    expect(formatProjectCode(2026, 42)).toBe("P2642");
    expect(formatProjectCode(2030, 1)).toBe("P3001");
    expect(formatProjectCode(2009, 99)).toBe("P0999");
  });
  it("연도별 999개를 넘으면 오류", () => {
    expect(() => formatProjectCode(2026, 100)).toThrow(CodeRuleError);
    expect(() => formatProjectCode(2026, 0)).toThrow(CodeRuleError);
  });
  it("파싱", () => {
    expect(parseProjectCode("P2642")).toEqual({ yy: "26", seq: 42 });
    expect(parseProjectCode("P26042")).toBeNull();
    expect(parseProjectCode("P264")).toBeNull();
    expect(parseProjectCode("p2642")).toBeNull();
  });
});

describe("파생 코드 PYYSS-TT", () => {
  it("접미어 순서 AA..ZZ", () => {
    expect(indexToSuffix(0)).toBe("AA");
    expect(indexToSuffix(1)).toBe("AB");
    expect(indexToSuffix(26)).toBe("BA");
    expect(indexToSuffix(675)).toBe("ZZ");
    expect(() => indexToSuffix(676)).toThrow(CodeRuleError);
    for (let i = 0; i < 676; i++) expect(suffixToIndex(indexToSuffix(i))).toBe(i);
  });
  it("비어 있는 첫 접미어", () => {
    expect(nextFreeSuffix([])).toBe("AA");
    expect(nextFreeSuffix(["AA", "AB", "AD"])).toBe("AC");
    const all = Array.from({ length: 676 }, (_, i) => indexToSuffix(i));
    expect(() => nextFreeSuffix(all)).toThrow(CodeRuleError);
  });
  it("형식과 파싱", () => {
    expect(formatDerivedCode("P2642", "AB")).toBe("P2642-AB");
    expect(() => formatDerivedCode("P2642", "ab")).toThrow(CodeRuleError);
    expect(() => formatDerivedCode("C0001", "AB")).toThrow(CodeRuleError);
    expect(parseDerivedCode("P2642-AB")).toEqual({ projectCode: "P2642", suffix: "AB" });
    expect(parseDerivedCode("P2642-A1")).toBeNull();
  });
});

describe("한국 시간 연도", () => {
  it("UTC 12월 31일 15시 이후는 다음 해", () => {
    expect(currentYearKST(new Date("2026-12-31T14:59:00Z"))).toBe(2026);
    expect(currentYearKST(new Date("2026-12-31T15:00:00Z"))).toBe(2027);
  });
});
