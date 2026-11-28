import { ok, handle } from "@/lib/http";
import { getSnapshot } from "@/server/sync";
import { requireSyncToken } from "@/server/sync-auth";

/** 자식 시스템 전체 복제: GET /api/sync/snapshot */
export const GET = handle(async (req: Request) => {
  requireSyncToken(req);
  return ok(await getSnapshot());
});
