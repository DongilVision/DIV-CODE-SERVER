import { z } from "zod";
import { ok, handle, parseBody } from "@/lib/http";
import { reportApplied } from "@/server/systems";
import { requireSyncToken } from "@/server/sync-auth";

const schema = z.object({
  clientId: z.string().min(1).max(40),
  version: z.number().int().min(0),
});

/** 자식 시스템 적용 버전 보고: POST /api/sync/ack { clientId, version } */
export const POST = handle(async (req: Request) => {
  requireSyncToken(req);
  const { clientId, version } = await parseBody(req, schema);
  await reportApplied(clientId, version);
  return ok({ clientId, version });
});
