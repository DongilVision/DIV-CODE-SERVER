import { ok, handle, parseBody } from "@/lib/http";
import { memoOrderSchema } from "@/domain/schemas";
import { actorOf } from "@/server/auth/actor";
import { reorderMemos } from "@/server/memos";

/** 메모 순서 저장: PUT { ids: [...] } (끌어서 옮긴 결과) */
export const PUT = handle(async (req: Request) => {
  const { ids } = await parseBody(req, memoOrderSchema);
  return ok(await reorderMemos(actorOf(req), ids));
});
