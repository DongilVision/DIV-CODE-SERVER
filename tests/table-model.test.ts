import { describe, expect, it } from "vitest";
import { applyFilters, applySearch, applySort, distinctValues, groupRows, nextSort, type ColumnModel } from "@/components/data/table-model";

interface Row {
  code: string;
  name: string;
  status: string;
  count: number | null;
}

const rows: Row[] = [
  { code: "P26002", name: "나 프로젝트", status: "ACTIVE", count: 3 },
  { code: "P26010", name: "가 프로젝트", status: "CLOSED", count: null },
  { code: "P26001", name: "다 프로젝트", status: "ACTIVE", count: 12 },
];

const label = (v: unknown) => (v === "ACTIVE" ? "진행" : v === "CLOSED" ? "종료" : String(v));
const cols: ColumnModel<Row>[] = [
  { key: "code", header: "코드", value: (r) => r.code },
  { key: "name", header: "이름", value: (r) => r.name },
  { key: "status", header: "상태", value: (r) => r.status, label },
  { key: "count", header: "수", value: (r) => r.count },
];

describe("테이블 모델", () => {
  it("열 정렬: 오름·내림, 빈 값은 항상 뒤", () => {
    expect(applySort(rows, cols, { key: "code", dir: "asc" }).map((r) => r.code)).toEqual(["P26001", "P26002", "P26010"]);
    expect(applySort(rows, cols, { key: "name", dir: "desc" }).map((r) => r.name[0])).toEqual(["다", "나", "가"]);
    expect(applySort(rows, cols, { key: "count", dir: "asc" }).map((r) => r.count)).toEqual([3, 12, null]);
    expect(applySort(rows, cols, { key: "count", dir: "desc" }).map((r) => r.count)).toEqual([12, 3, null]);
  });

  it("정렬 순환: 없음 → 오름 → 내림 → 없음", () => {
    expect(nextSort(null, "code")).toEqual({ key: "code", dir: "asc" });
    expect(nextSort({ key: "code", dir: "asc" }, "code")).toEqual({ key: "code", dir: "desc" });
    expect(nextSort({ key: "code", dir: "desc" }, "code")).toBeNull();
  });

  it("검색은 표시 이름(라벨)도 찾는다", () => {
    expect(applySearch(rows, cols, "종료").map((r) => r.code)).toEqual(["P26010"]);
    expect(applySearch(rows, cols, "p2600").length).toBe(2);
  });

  it("선택 필터와 텍스트 필터", () => {
    expect(applyFilters(rows, cols, { status: ["ACTIVE"] }).length).toBe(2);
    expect(applyFilters(rows, cols, { status: ["ACTIVE"], name: "다" }).map((r) => r.code)).toEqual(["P26001"]);
    expect(applyFilters(rows, cols, { status: [] }).length).toBe(3);
  });

  it("그룹 묶기와 값 목록", () => {
    const groups = groupRows(rows, cols, "status")!;
    expect(groups.map((g) => [g.label, g.rows.length])).toEqual([
      ["진행", 2],
      ["종료", 1],
    ]);
    expect(groupRows(rows, cols, null)).toBeNull();
    expect(distinctValues(rows, cols[2])).toEqual([
      { value: "ACTIVE", label: "진행", count: 2 },
      { value: "CLOSED", label: "종료", count: 1 },
    ]);
  });
});
