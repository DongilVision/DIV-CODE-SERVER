/** "2026-11-28 13:04:05.123" → "2026-11-28" */
export const formatDate = (v: string | null | undefined) => (v ? v.slice(0, 10) : "");

/** "2026-11-28 13:04:05.123" → "2026-11-28 13:04" */
export const formatDateTime = (v: string | null | undefined) => (v ? v.slice(0, 16).replace("T", " ") : "");

export function formatRelative(v: string, now = Date.now()): string {
  const t = new Date(v.replace(" ", "T") + "+09:00").getTime();
  if (Number.isNaN(t)) return v;
  const sec = Math.round((now - t) / 1000);
  if (sec < 60) return "방금 전";
  if (sec < 3600) return `${Math.floor(sec / 60)}분 전`;
  if (sec < 86400) return `${Math.floor(sec / 3600)}시간 전`;
  if (sec < 86400 * 7) return `${Math.floor(sec / 86400)}일 전`;
  return formatDate(v);
}

export function formatPeriod(start: string | null, end: string | null): string {
  if (!start && !end) return "";
  return `${start ?? "미정"} ~ ${end ?? "미정"}`;
}
