import { ok, handle } from "@/lib/http";
import { getSnapshot } from "@/server/sync";

/** 자식 시스템 전체 복제: GET /api/sync/snapshot */
export const GET = handle(async () => ok(await getSnapshot()));
