import { ok, handle, parseBody } from "@/lib/http";
import { authSettingsSchema } from "@/domain/schemas";
import { actorOf } from "@/server/auth/actor";
import { getAuthSettings, updateAuthSettings } from "@/server/auth/settings";

/** 유효기간 기본값: GET/PUT /api/auth/settings (관리자, src/proxy.ts) */
export const GET = handle(async () => ok(await getAuthSettings()));

export const PUT = handle(async (req: Request) => {
  const input = await parseBody(req, authSettingsSchema);
  return ok(await updateAuthSettings(input, actorOf(req)));
});
