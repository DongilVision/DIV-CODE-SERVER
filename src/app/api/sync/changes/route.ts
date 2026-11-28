import { ok, handle } from "@/lib/http";
import { AppError } from "@/lib/errors";
import { getChanges } from "@/server/sync";
import { requireSyncToken } from "@/server/sync-auth";

/** 자식 시스템 증분 복제: GET /api/sync/changes?since=<version>&limit=<n> */
export const GET = handle(async (req: Request) => {
  requireSyncToken(req);
  const params = new URL(req.url).searchParams;
  const since = Number(params.get("since") ?? 0);
  const limit = Math.min(Number(params.get("limit") ?? 500), 1000);
  if (!Number.isInteger(since) || since < 0 || !Number.isInteger(limit) || limit < 1) {
    throw new AppError("since, limit 은 0 이상의 정수여야 합니다.");
  }
  return ok(await getChanges(since, limit));
});
