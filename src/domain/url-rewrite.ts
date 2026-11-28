// URL 대치 (순수 함수). 공유기(NAT) 뒤에서 내부 주소와 외부 주소가 다를 때 쓴다.
//  내부 http://192.168.0.10:3000/projects/P26042  ⇄  외부 https://code.dongilvision.com:8443/projects/P26042

export interface UrlRewriteRule {
  internalBase: string;
  externalBase: string;
  enabled: boolean;
}

export type RewriteDirection = "external" | "internal";

/** http(s) 주소를 "scheme://host[:port][/path]" 로 정규화. 끝 / 와 쿼리·해시는 뺀다 */
export function normalizeBase(raw: string): string | null {
  let u: URL;
  try {
    u = new URL(raw.trim());
  } catch {
    return null;
  }
  if (u.protocol !== "http:" && u.protocol !== "https:") return null;
  if (u.username || u.password) return null;
  const path = u.pathname.replace(/\/+$/, "");
  return `${u.protocol}//${u.host}${path}`.toLowerCase();
}

/** base 가 url 의 앞부분이고 경계(/ ? # 또는 끝)에서 끝나는지 */
function matchesBase(url: string, base: string): boolean {
  if (!url.toLowerCase().startsWith(base)) return false;
  const next = url.charAt(base.length);
  return next === "" || next === "/" || next === "?" || next === "#";
}

/**
 * url 을 내부→외부(external) 또는 외부→내부(internal) 주소로 바꾼다.
 * 여러 규칙이 맞으면 가장 긴(구체적인) 기준 주소를 쓴다. 맞는 규칙이 없으면 그대로 돌려준다.
 */
export function rewriteUrl(url: string, rules: UrlRewriteRule[], direction: RewriteDirection): string {
  const pairs = rules
    .filter((r) => r.enabled)
    .map((r) => {
      const from = normalizeBase(direction === "external" ? r.internalBase : r.externalBase);
      const to = normalizeBase(direction === "external" ? r.externalBase : r.internalBase);
      return from && to ? { from, to } : null;
    })
    .filter((p): p is { from: string; to: string } => !!p)
    .sort((a, b) => b.from.length - a.from.length);
  for (const { from, to } of pairs) {
    if (matchesBase(url, from)) return to + url.slice(from.length);
  }
  return url;
}

/** 요청 Host 가 어떤 규칙의 외부 주소와 같으면 외부 접속으로 본다 */
export function isExternalHost(host: string | null | undefined, rules: UrlRewriteRule[]): boolean {
  if (!host) return false;
  const h = host.toLowerCase();
  return rules.some((r) => {
    if (!r.enabled) return false;
    try {
      return new URL(r.externalBase).host.toLowerCase() === h;
    } catch {
      return false;
    }
  });
}
