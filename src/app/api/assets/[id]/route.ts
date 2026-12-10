import { ok, handle, parseBody } from "@/lib/http";
import { AppError } from "@/lib/errors";
import { assetUpdateSchema } from "@/domain/schemas";
import { deleteAsset, getAsset, updateAsset } from "@/server/assets";

type Ctx = { params: Promise<{ id: string }> };

async function assetId({ params }: Ctx): Promise<number> {
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) throw new AppError("잘못된 재물 번호입니다.");
  return id;
}

export const GET = handle(async (_req: Request, ctx: Ctx) => ok(await getAsset(await assetId(ctx))));

export const PATCH = handle(async (req: Request, ctx: Ctx) => {
  const input = await parseBody(req, assetUpdateSchema);
  return ok(await updateAsset(await assetId(ctx), input));
});

export const DELETE = handle(async (_req: Request, ctx: Ctx) => {
  await deleteAsset(await assetId(ctx));
  return ok({ deleted: true });
});
