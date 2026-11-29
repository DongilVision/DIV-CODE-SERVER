import { describe, expect, it } from "vitest";
import { MEMO_PAGE_SIZE, memoCheckCount, moveItem, parseMemoLines, sortMemos, toggleMemoCheck } from "@/domain/memos";
import { memoCreateSchema, memoUpdateSchema } from "@/domain/schemas";

describe("메모카드", () => {
  it("한 화면 12장 (4 x 3)", () => expect(MEMO_PAGE_SIZE).toBe(12));

  it("moveItem: 앞 · 뒤 · 끝 넘어로 옮긴다", () => {
    const l = ["a", "b", "c", "d"];
    expect(moveItem(l, 0, 2)).toEqual(["b", "c", "a", "d"]);
    expect(moveItem(l, 3, 0)).toEqual(["d", "a", "b", "c"]);
    expect(moveItem(l, 1, 99)).toEqual(["a", "c", "d", "b"]);
    expect(l).toEqual(["a", "b", "c", "d"]); // 원본은 그대로
  });

  it("입력: 기본 우선순위 B, 프로젝트 코드는 대문자 · 빈 값은 null", () => {
    expect(memoCreateSchema.parse({ title: " 할 일 " })).toEqual({ title: "할 일", content: "", priority: "B", starred: false, projectCode: null, progress: 0 });
    expect(memoUpdateSchema.parse({ progress: 60 }).progress).toBe(60);
    expect(() => memoUpdateSchema.parse({ progress: 50 })).toThrow("20% 단위");
    expect(() => memoUpdateSchema.parse({ progress: 120 })).toThrow("20% 단위");
    expect(memoUpdateSchema.parse({ projectCode: "p26042" }).projectCode).toBe("P26042");
    expect(memoUpdateSchema.parse({ projectCode: "" }).projectCode).toBeNull();
    expect(() => memoUpdateSchema.parse({ projectCode: "X1" })).toThrow("프로젝트 코드");
    expect(() => memoCreateSchema.parse({ title: "x", priority: "D" })).toThrow("S · A · B · C");
    expect(() => memoCreateSchema.parse({ title: "  " })).toThrow("제목");
  });

  it("정렬: 같은 값끼리는 직접 정한 순서를 지킨다", () => {
    const l = [
      { id: 1, priority: "B", progress: 40, starred: false },
      { id: 2, priority: "S", progress: 100, starred: true },
      { id: 3, priority: "C", progress: 0, starred: false },
      { id: 4, priority: "S", progress: 40, starred: true },
    ];
    const ids = (s: Parameters<typeof sortMemos>[1]) => sortMemos(l, s).map((m) => m.id);
    expect(ids("manual")).toEqual([1, 2, 3, 4]);
    expect(ids("priority")).toEqual([2, 4, 1, 3]);
    expect(ids("progress")).toEqual([3, 1, 4, 2]);
    expect(ids("starred")).toEqual([2, 4, 1, 3]);
    expect(l.map((m) => m.id)).toEqual([1, 2, 3, 4]); // 원본은 그대로
  });

  it("체크리스트: [] 로 시작하는 줄은 체크박스, 누르면 [x] ↔ []", () => {
    const c = "할 일\n[] 첫째\n[ ] 둘째\n[x] 셋째\n  [V] 들여쓴 것\n그냥 [ ] 글";
    const lines = parseMemoLines(c);
    expect(lines.map((l) => (l.kind === "check" ? `${l.checked ? "v" : "o"}:${l.text}` : `t:${l.text}`))).toEqual([
      "t:할 일",
      "o:첫째",
      "o:둘째",
      "v:셋째",
      "v:들여쓴 것",
      "t:그냥 [ ] 글",
    ]);
    expect(memoCheckCount(c)).toEqual({ done: 2, total: 4 });
    expect(toggleMemoCheck(c, 1).split("\n")[1]).toBe("[x] 첫째");
    expect(toggleMemoCheck(c, 3).split("\n")[3]).toBe("[] 셋째");
    expect(toggleMemoCheck(c, 4).split("\n")[4]).toBe("  [] 들여쓴 것");
    expect(toggleMemoCheck(c, 0)).toBe(c); // 글 줄은 그대로
    expect(toggleMemoCheck("[]", 0)).toBe("[x]");
  });
});
