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

// ── 체크리스트: 내용 줄이 [] 로 시작하면 체크박스 ──
//  []  ·  [ ]  → 안 한 일,  [x] · [X] · [v] · [V] → 한 일. 앞의 공백은 들여쓰기로 둔다
const CHECK_RE = /^(\s*)\[( ?|[xXvV])\]\s?(.*)$/;

export type MemoLine =
  | { kind: "check"; line: number; checked: boolean; text: string; indent: string }
  | { kind: "text"; line: number; text: string };

export function parseMemoLines(content: string): MemoLine[] {
  return content.split(/\r?\n/).map((raw, line) => {
    const m = CHECK_RE.exec(raw);
    if (!m) return { kind: "text", line, text: raw };
    return { kind: "check", line, checked: m[2] !== "" && m[2] !== " ", text: m[3], indent: m[1] };
  });
}

/** line 번째 체크박스를 뒤집은 새 내용. 체크하면 [x], 풀면 [] 로 쓴다. 체크박스 줄이 아니면 그대로 */
export function toggleMemoCheck(content: string, line: number): string {
  const lines = content.split(/\r?\n/);
  const m = CHECK_RE.exec(lines[line] ?? "");
  if (!m) return content;
  const checked = m[2] !== "" && m[2] !== " ";
  lines[line] = `${m[1]}${checked ? "[]" : "[x]"} ${m[3]}`.replace(/\s+$/, "");
  return lines.join("\n");
}

/** 체크박스 개수와 한 개수 */
export function memoCheckCount(content: string): { done: number; total: number } {
  const checks = parseMemoLines(content).filter((l) => l.kind === "check");
  return { done: checks.filter((l) => l.kind === "check" && l.checked).length, total: checks.length };
}
