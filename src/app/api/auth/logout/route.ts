import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { handle } from "@/lib/http";
import { clientInfo, logout, SESSION_COOKIE } from "@/server/auth/session";

/** 로그아웃: POST /api/auth/logout (코드서버 세션만. 이미 들어간 다른 시스템 세션은 그대로) */
export const POST = handle(async (req: Request) => {
  await logout((await cookies()).get(SESSION_COOKIE)?.value, clientInfo(req));
  const res = NextResponse.json({ data: { ok: true } });
  res.cookies.delete(SESSION_COOKIE);
  return res;
});
