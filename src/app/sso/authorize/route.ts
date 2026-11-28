import { cookies } from "next/headers";
import { clientInfo, getSessionUser, SESSION_COOKIE } from "@/server/auth/session";
import { authorize } from "@/server/sso/authorize";
import { ssoErrorPage } from "@/server/sso/error-page";

/**
 * SSO 시작점: GET /sso/authorize?client_id=&redirect_uri=&state=  (docs/심플SSO설계.txt 5-2)
 * 코드서버에 로그인돼 있으면 서명 토큰을 붙여 바로 되돌려 보내고, 아니면 로그인 화면으로 보낸다.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const q = url.searchParams;
  const user = await getSessionUser((await cookies()).get(SESSION_COOKIE)?.value);
  const result = await authorize(
    { clientId: q.get("client_id"), redirectUri: q.get("redirect_uri"), state: q.get("state") },
    user,
    clientInfo(req),
    url.origin,
  );
  const headers = { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" };
  if (result.kind === "error") return ssoErrorPage(result.message, result.status);
  if (result.kind === "login") {
    return new Response(null, { status: 302, headers: { ...headers, Location: `/login?next=${encodeURIComponent(url.pathname + url.search)}` } });
  }
  return new Response(null, { status: 302, headers: { ...headers, Location: result.location } });
}
