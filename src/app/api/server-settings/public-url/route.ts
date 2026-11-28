import { ok, handle, parseBody } from "@/lib/http";
import { publicUrlSchema } from "@/domain/schemas";
import { actorOf } from "@/server/auth/actor";
import { getPublicUrl, setPublicUrl } from "@/server/public-url";

/** 대표 URL: GET/PUT /api/server-settings/public-url { url } (관리자, src/proxy.ts) */
export const GET = handle(async () => ok(await getPublicUrl()));

export const PUT = handle(async (req: Request) => {
  const { url } = await parseBody(req, publicUrlSchema);
  return ok(await setPublicUrl(url, actorOf(req)));
});
