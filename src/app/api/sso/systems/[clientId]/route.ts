import { ok, handle, parseBody } from "@/lib/http";
import { systemUpdateSchema } from "@/domain/schemas";
import { actorOf } from "@/server/auth/actor";
import { updateSystem } from "@/server/systems";

type Ctx = { params: Promise<{ clientId: string }> };

/** 연동 시스템 SSO 설정 수정: PATCH /api/sso/systems/{clientId} (관리자) */
export const PATCH = handle(async (req: Request, { params }: Ctx) => {
  const input = await parseBody(req, systemUpdateSchema);
  return ok(await updateSystem((await params).clientId, input, actorOf(req)));
});
