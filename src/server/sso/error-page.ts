import "server-only";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** SSO 오류 화면 (되돌려 보내지 않고 여기서 멈춘다) */
export function ssoErrorPage(message: string, status = 400): Response {
  const html = `<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>로그인할 수 없습니다 · 코드서버</title>
<body style="font-family:system-ui,'Pretendard',sans-serif;max-width:560px;margin:12vh auto;padding:0 24px;color:#1b1f24">
<h1 style="font-size:22px">로그인할 수 없습니다</h1>
<p style="line-height:1.6">${esc(message)}</p>
<p style="color:#666;font-size:14px">계속되면 코드서버 관리자에게 이 화면을 보여 주세요.</p>
<p><a href="/login">코드서버 로그인 화면으로</a></p>
</body></html>`;
  return new Response(html, {
    status,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
  });
}
