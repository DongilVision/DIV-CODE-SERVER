import { ok, handle, parseBody } from "@/lib/http";
import { derivedCreateSchema } from "@/domain/schemas";
import { createDerivedCode, listDerivedCodes } from "@/server/derived-codes";

type Ctx = { params: Promise<{ code: string }> };

export const GET = handle(async (_req: Request, { params }: Ctx) => ok(await listDerivedCodes((await params).code)));

export const POST = handle(async (req: Request, { params }: Ctx) => {
  const input = await parseBody(req, derivedCreateSchema);
  return ok(await createDerivedCode((await params).code, input), 201);
});
