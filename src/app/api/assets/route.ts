import { ok, handle, parseBody } from "@/lib/http";
import { assetCreateSchema } from "@/domain/schemas";
import { createAsset, listAssets } from "@/server/assets";

export const GET = handle(async () => ok(await listAssets()));

export const POST = handle(async (req: Request) => {
  const input = await parseBody(req, assetCreateSchema);
  return ok(await createAsset(input), 201);
});
