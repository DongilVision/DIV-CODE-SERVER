/** 대표 URL 정리: "div.iptime.org:9000" → "http://div.iptime.org:9000". 경로 · 쿼리는 버리고 출처(origin)만. 잘못되면 null */
export function normalizePublicUrl(raw: string): string | null {
  const v = raw.trim();
  if (!v) return null;
  try {
    const u = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(v) ? v : `http://${v}`);
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    if (u.username || u.password) return null;
    return u.origin;
  } catch {
    return null;
  }
}
