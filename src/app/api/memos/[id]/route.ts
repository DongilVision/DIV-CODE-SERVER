import { ok, handle, parseBody } from "@/lib/http";
import { AppError } from "@/lib/errors";
import { memoUpdateSchema } from "@/domain/schemas";
import { actorOf } from "@/server/auth/actor";
import { deleteMemo, updateMemo } from "@/server/memos";

type Ctx = { params: Promise<{ id: string }> };

async function memoId({ params }: Ctx): Promise<number> {
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) throw new AppError("잘못된 메모 번호입니다.");
  return id;
}

export const PATCH = handle(async (req: Request, ctx: Ctx) => {
  const input = await parseBody(req, memoUpdateSchema);
  return ok(await updateMemo(actorOf(req), await memoId(ctx), input));
});

export const DELETE = handle(async (req: Request, ctx: Ctx) => {
  await deleteMemo(actorOf(req), await memoId(ctx));
  return ok({ deleted: true });
});
