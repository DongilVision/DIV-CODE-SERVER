/** 한 화면 4 x 3 */
export const MEMO_PAGE_SIZE = 12;

/** from 의 항목을 to 자리로 옮긴 새 배열 (to 는 0 ~ 길이-1 로 맞춘다) */
export function moveItem<T>(list: T[], from: number, to: number): T[] {
  const next = list.slice();
  const [item] = next.splice(from, 1);
  next.splice(Math.max(0, Math.min(to, next.length)), 0, item);
  return next;
}

/** 메모 정렬: 직접(끌어서 정한 순서) · 우선순위 · 진척율 · 별표 */
export type MemoSort = "manual" | "priority" | "progress" | "starred";
export const MEMO_SORTS: { value: MemoSort; label: string }[] = [
  { value: "manual", label: "직접" },
  { value: "priority", label: "우선순위" },
  { value: "progress", label: "진척율" },
  { value: "starred", label: "별표" },
];

const PRIORITY_RANK: Record<string, number> = { S: 0, A: 1, B: 2, C: 3 };

interface Sortable {
  priority: string;
  progress: number;
  starred: boolean;
}

/**
 * 정렬한 새 배열. 같은 값끼리는 직접 정한 순서(들어온 순서)를 지킨다.
 *  우선순위 S → C · 진척율 낮은 것 먼저(남은 일이 많은 것) · 별표 있는 것 먼저
 */
export function sortMemos<T extends Sortable>(list: T[], sort: MemoSort): T[] {
  if (sort === "manual") return list;
  const key = (m: T): number =>
    sort === "priority" ? PRIORITY_RANK[m.priority] ?? 9 : sort === "progress" ? m.progress : m.starred ? 0 : 1;
  return list
    .map((m, i) => ({ m, i }))
    .sort((a, b) => key(a.m) - key(b.m) || a.i - b.i)
    .map((x) => x.m);
}
