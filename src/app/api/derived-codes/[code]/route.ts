import { ok, handle, parseBody } from "@/lib/http";
import { derivedUpdateSchema } from "@/domain/schemas";
import { getDerivedCode, updateDerivedCode } from "@/server/derived-codes";

type Ctx = { params: Promise<{ code: string }> };

export const GET = handle(async (_req: Request, { params }: Ctx) => ok(await getDerivedCode((await params).code)));

export const PATCH = handle(async (req: Request, { params }: Ctx) => {
  const input = await parseBody(req, derivedUpdateSchema);
  return ok(await updateDerivedCode((await params).code, input));
});
