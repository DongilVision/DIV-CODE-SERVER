import { ok, handle, parseBody } from "@/lib/http";
import { customerCreateSchema } from "@/domain/schemas";
import { createCustomer, listCustomers } from "@/server/customers";

export const GET = handle(async () => ok(await listCustomers()));

export const POST = handle(async (req: Request) => {
  const input = await parseBody(req, customerCreateSchema);
  return ok(await createCustomer(input), 201);
});
