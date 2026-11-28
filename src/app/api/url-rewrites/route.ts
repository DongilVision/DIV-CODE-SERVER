import { ok, handle, parseBody } from "@/lib/http";
import { urlRewriteCreateSchema } from "@/domain/schemas";
import { createUrlRewrite, listUrlRewrites } from "@/server/url-rewrites";

export const GET = handle(async () => ok(await listUrlRewrites()));

export const POST = handle(async (req: Request) => {
  const input = await parseBody(req, urlRewriteCreateSchema);
  return ok(await createUrlRewrite(input), 201);
});
