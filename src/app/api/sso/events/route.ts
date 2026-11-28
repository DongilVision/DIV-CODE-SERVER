import { ok, handle } from "@/lib/http";
import { listSsoEvents } from "@/server/auth/events";

/** SSO 기록: GET /api/sso/events?empNo=&clientId=&limit= (관리자) */
export const GET = handle(async (req: Request) => {
  const q = new URL(req.url).searchParams;
  return ok(await listSsoEvents({ empNo: q.get("empNo") ?? undefined, clientId: q.get("clientId") ?? undefined, limit: Number(q.get("limit") ?? 100) }));
});
