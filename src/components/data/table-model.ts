// 테이블 정렬·필터·그룹 계산 (화면과 분리된 순수 함수)

export type CellValue = string | number | null | undefined;

export interface ColumnModel<T> {
  key: string;
  header: string;
  value: (row: T) => CellValue;
  /** 필터·그룹 표시용 이름 (예: ACTIVE → 활성) */
  label?: (value: CellValue) => string;
  sortable?: boolean;
  filter?: "text" | "select" | false;
  groupable?: boolean;
}

export type SortDir = "asc" | "desc";
export interface SortState {
  key: string;
  dir: SortDir;
}

/** key → 텍스트 필터는 string, 선택 필터는 허용 값 목록 */
export type FilterState = Record<string, string | string[]>;

export interface RowGroup<T> {
  key: string;
  label: string;
  rows: T[];
}

const collator = new Intl.Collator("ko", { numeric: true, sensitivity: "base" });

export function compareValues(a: CellValue, b: CellValue): number {
  const aEmpty = a === null || a === undefined || a === "";
  const bEmpty = b === null || b === undefined || b === "";
  if (aEmpty || bEmpty) return aEmpty === bEmpty ? 0 : aEmpty ? 1 : -1; // 빈 값은 항상 뒤로
  if (typeof a === "number" && typeof b === "number") return a - b;
  return collator.compare(String(a), String(b));
}

export const labelOf = <T>(col: ColumnModel<T>, v: CellValue) =>
  col.label ? col.label(v) : v === null || v === undefined || v === "" ? "(없음)" : String(v);

export function applySearch<T>(rows: T[], columns: ColumnModel<T>[], search: string): T[] {
  const q = search.trim().toLowerCase();
  if (!q) return rows;
  return rows.filter((row) =>
    columns.some((c) => {
      const v = c.value(row);
      return v !== null && v !== undefined && (String(v).toLowerCase().includes(q) || labelOf(c, v).toLowerCase().includes(q));
    }),
  );
}

export function applyFilters<T>(rows: T[], columns: ColumnModel<T>[], filters: FilterState): T[] {
  const active = Object.entries(filters).filter(([, f]) => (Array.isArray(f) ? f.length > 0 : f.trim() !== ""));
  if (active.length === 0) return rows;
  const byKey = new Map(columns.map((c) => [c.key, c]));
  return rows.filter((row) =>
    active.every(([key, f]) => {
      const col = byKey.get(key);
      if (!col) return true;
      const v = col.value(row);
      if (Array.isArray(f)) return f.includes(v === null || v === undefined ? "" : String(v));
      const q = f.trim().toLowerCase();
      return v !== null && v !== undefined && (String(v).toLowerCase().includes(q) || labelOf(col, v).toLowerCase().includes(q));
    }),
  );
}

export function applySort<T>(rows: T[], columns: ColumnModel<T>[], sort: SortState | null): T[] {
  if (!sort) return rows;
  const col = columns.find((c) => c.key === sort.key);
  if (!col) return rows;
  const sign = sort.dir === "asc" ? 1 : -1;
  return [...rows].sort((a, b) => {
    const av = col.value(a);
    const bv = col.value(b);
    const empty = (v: CellValue) => v === null || v === undefined || v === "";
    if (empty(av) || empty(bv)) return compareValues(av, bv); // 빈 값은 방향과 무관하게 뒤
    return sign * compareValues(av, bv);
  });
}

export function groupRows<T>(rows: T[], columns: ColumnModel<T>[], groupKey: string | null): RowGroup<T>[] | null {
  if (!groupKey) return null;
  const col = columns.find((c) => c.key === groupKey);
  if (!col) return null;
  const map = new Map<string, RowGroup<T>>();
  for (const row of rows) {
    const v = col.value(row);
    const k = v === null || v === undefined ? "" : String(v);
    let g = map.get(k);
    if (!g) {
      g = { key: k, label: labelOf(col, v), rows: [] };
      map.set(k, g);
    }
    g.rows.push(row);
  }
  return [...map.values()].sort((a, b) => compareValues(a.key, b.key));
}

/** 선택 필터에 보여 줄 값 목록과 개수 */
export function distinctValues<T>(rows: T[], col: ColumnModel<T>): { value: string; label: string; count: number }[] {
  const map = new Map<string, { value: string; label: string; count: number }>();
  for (const row of rows) {
    const v = col.value(row);
    const k = v === null || v === undefined ? "" : String(v);
    const item = map.get(k) ?? { value: k, label: labelOf(col, v), count: 0 };
    item.count++;
    map.set(k, item);
  }
  return [...map.values()].sort((a, b) => compareValues(a.value, b.value));
}

export function nextSort(current: SortState | null, key: string): SortState | null {
  if (!current || current.key !== key) return { key, dir: "asc" };
  if (current.dir === "asc") return { key, dir: "desc" };
  return null;
}
