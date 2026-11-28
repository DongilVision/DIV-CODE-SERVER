import { ok, handle, parseBody } from "@/lib/http";
import { AppError } from "@/lib/errors";
import { urlRewriteUpdateSchema } from "@/domain/schemas";
import { deleteUrlRewrite, updateUrlRewrite } from "@/server/url-rewrites";

type Ctx = { params: Promise<{ id: string }> };

const idOf = async (params: Ctx["params"]) => {
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id < 1) throw new AppError("규칙 번호가 올바르지 않습니다.");
  return id;
};

export const PATCH = handle(async (req: Request, { params }: Ctx) => {
  const input = await parseBody(req, urlRewriteUpdateSchema);
  return ok(await updateUrlRewrite(await idOf(params), input));
});

export const DELETE = handle(async (_req: Request, { params }: Ctx) => {
  await deleteUrlRewrite(await idOf(params));
  return ok({ deleted: true });
});
