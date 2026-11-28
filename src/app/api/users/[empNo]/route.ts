import { ok, handle, parseBody } from "@/lib/http";
import { userUpdateSchema } from "@/domain/schemas";
import { getUser, updateUser } from "@/server/users";

type Ctx = { params: Promise<{ empNo: string }> };

export const GET = handle(async (_req: Request, { params }: Ctx) => ok(await getUser((await params).empNo)));

export const PATCH = handle(async (req: Request, { params }: Ctx) => {
  const input = await parseBody(req, userUpdateSchema);
  return ok(await updateUser((await params).empNo, input));
});
