import { ok, handle, parseBody } from "@/lib/http";
import { memoCreateSchema } from "@/domain/schemas";
import { actorOf } from "@/server/auth/actor";
import { createMemo, listMemos } from "@/server/memos";

/** 내 메모카드: GET 목록(순서대로) · POST 새 메모(맨 앞) */
export const GET = handle(async (req: Request) => ok(await listMemos(actorOf(req))));

export const POST = handle(async (req: Request) => {
  const input = await parseBody(req, memoCreateSchema);
  return ok(await createMemo(actorOf(req), input), 201);
});
