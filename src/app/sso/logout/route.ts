import { cookies } from "next/headers";
import { clientInfo, logout, SESSION_COOKIE } from "@/server/auth/session";
import { logoutReturn } from "@/server/sso/authorize";
import { listSystemSso } from "@/server/systems";

/**
 * 모든 시스템에서 로그아웃(다음 SSO 부터 암호를 묻게): GET /sso/logout?return=
 * return 은 등록된 돌아갈 주소와 같은 호스트일 때만 따른다. 아니면 코드서버 로그인 화면.
 */
export async function GET(req: Request) {
  const jar = await cookies();
  await logout(jar.get(SESSION_COOKIE)?.value, clientInfo(req));
  jar.delete(SESSION_COOKIE);
  const back = await logoutReturn(new URL(req.url).searchParams.get("return"), async () =>
    (await listSystemSso()).flatMap((s) => s.redirectUris),
  );
  return new Response(null, { status: 302, headers: { Location: back ?? "/login", "Cache-Control": "no-store" } });
}
