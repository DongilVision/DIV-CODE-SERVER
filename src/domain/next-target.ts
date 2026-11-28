/** 로그인한 뒤 갈 곳: 코드서버 안의 주소만 (//다른사이트 로 보내지 않게, /login 으로 되돌아가지 않게). 맞지 않으면 null */
export function safeNext(next: string | null | undefined): string | null {
  if (!next) return null;
  if (!next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\") || next.startsWith("/login")) return null;
  return next;
}
