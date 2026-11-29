/** 한 화면 4 x 3 */
export const MEMO_PAGE_SIZE = 12;

/** from 의 항목을 to 자리로 옮긴 새 배열 (to 는 0 ~ 길이-1 로 맞춘다) */
export function moveItem<T>(list: T[], from: number, to: number): T[] {
  const next = list.slice();
  const [item] = next.splice(from, 1);
  next.splice(Math.max(0, Math.min(to, next.length)), 0, item);
  return next;
}
