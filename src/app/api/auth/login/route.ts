import { NextResponse } from "next/server";
import { handle, parseBody } from "@/lib/http";
import { loginSchema } from "@/domain/schemas";
import { clientInfo, login, SESSION_COOKIE } from "@/server/auth/session";

/** 로그인: POST /api/auth/login { empNo, password } → cs_session 쿠키 */
export const POST = handle(async (req: Request) => {
  const { empNo, password } = await parseBody(req, loginSchema);
  const { token, user, maxAgeSec } = await login(empNo, password, clientInfo(req));
  const res = NextResponse.json({ data: user });
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: maxAgeSec,
    secure: new URL(req.url).protocol === "https:",
  });
  return res;
});
