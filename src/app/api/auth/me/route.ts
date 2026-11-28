import { cookies } from "next/headers";
import { ok, handle } from "@/lib/http";
import { AppError } from "@/lib/errors";
import { getSessionUser, SESSION_COOKIE } from "@/server/auth/session";

/** 지금 로그인한 사람: GET /api/auth/me → {data: SessionUser} 또는 401 */
export const GET = handle(async () => {
  const user = await getSessionUser((await cookies()).get(SESSION_COOKIE)?.value);
  if (!user) throw new AppError("로그인이 필요합니다.", 401, "UNAUTHORIZED");
  return ok(user);
});
