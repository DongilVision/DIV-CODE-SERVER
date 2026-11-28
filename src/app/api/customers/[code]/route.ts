import { ok, handle, parseBody } from "@/lib/http";
import { customerUpdateSchema } from "@/domain/schemas";
import { getCustomer, updateCustomer } from "@/server/customers";

type Ctx = { params: Promise<{ code: string }> };

export const GET = handle(async (_req: Request, { params }: Ctx) => ok(await getCustomer((await params).code)));

export const PATCH = handle(async (req: Request, { params }: Ctx) => {
  const input = await parseBody(req, customerUpdateSchema);
  return ok(await updateCustomer((await params).code, input));
});
