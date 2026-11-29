import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser, SESSION_COOKIE } from "@/server/auth/session";
import { ACTOR_HEADER } from "@/server/auth/actor";
import { SPECIAL_PATHS } from "@/domain/special";

/**
 * 로그인 문지기 (docs/심플SSO설계.txt 5-4).
 *  - 로그인 없이 여는 것: 로그인 화면 · 로그인 API · SSO · 상태 확인 · 자식 시스템 복제 API(토큰으로 따로 보호)
 *  - 그 밖은 코드서버 세션이 있어야 하고, 관리 화면 · 관리 API 는 관리자만.
 *    관리자가 아니면 /me (로그인됨 · 로그아웃) 만 본다.
 *  - 확인한 사번을 x-cs-emp-no 머리글로 넘긴다 (변경 이력 · SSO 기록의 actor). 브라우저가 보낸 같은 머리글은 지운다.
 */
// /api/sso/connect: 연동 시스템이 CODESERVER_URL 만으로 공유 DB 접속 정보를 받는다 (보호는 MySQL 계정의 접속 IP 제한, server/sso/connect.ts)
const OPEN = [/^\/login\/?$/, /^\/api\/auth\/(login|logout|me)$/, /^\/sso\//, /^\/api\/sso\/connect$/, /^\/api\/health$/, /^\/api\/sync\//];
// /api/auth/settings (유효기간) 는 관리자만 — 본인용은 me · logout 뿐
const SELF = [/^\/me\/?$/, /^\/api\/auth\/(login|logout|me)$/];

export async function proxy(req: NextRequest) {
  const path = req.nextUrl.pathname;
  const headers = new Headers(req.headers);
  headers.delete(ACTOR_HEADER);
  if (OPEN.some((r) => r.test(path))) return NextResponse.next({ request: { headers } });

  const isApi = path.startsWith("/api/");
  const user = await getSessionUser(req.cookies.get(SESSION_COOKIE)?.value);
  if (!user) {
    if (isApi) return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "로그인이 필요합니다." } }, { status: 401 });
    const login = new URL("/login", req.url);
    login.searchParams.set("next", path + req.nextUrl.search);
    return NextResponse.redirect(login);
  }
  // 특수 메뉴 (메모카드 …) 는 정해진 사람만
  if (SPECIAL_PATHS.some((r) => r.test(path))) {
    if (!user.special) {
      if (isApi) return NextResponse.json({ error: { code: "FORBIDDEN", message: "이 메뉴를 쓸 수 없습니다." } }, { status: 403 });
      return NextResponse.redirect(new URL(user.isAdmin ? "/" : "/me", req.url));
    }
  } else if (!user.isAdmin && !SELF.some((r) => r.test(path))) {
    if (isApi) return NextResponse.json({ error: { code: "FORBIDDEN", message: "코드서버 관리자만 쓸 수 있습니다." } }, { status: 403 });
    return NextResponse.redirect(new URL("/me", req.url));
  }
  headers.set(ACTOR_HEADER, user.empNo);
  return NextResponse.next({ request: { headers } });
}

export const config = {
  // 정적 파일 · 로고는 거치지 않는다
  matcher: ["/((?!_next/|brand/|favicon\\.ico).*)"],
};
