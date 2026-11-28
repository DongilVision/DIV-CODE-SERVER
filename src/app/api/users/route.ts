import { ok, handle, parseBody } from "@/lib/http";
import { userCreateSchema } from "@/domain/schemas";
import { createUser, listUsers } from "@/server/users";

export const GET = handle(async () => ok(await listUsers()));

export const POST = handle(async (req: Request) => {
  const input = await parseBody(req, userCreateSchema);
  return ok(await createUser(input), 201);
});
