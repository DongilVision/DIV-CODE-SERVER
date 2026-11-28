import { ok, handle, parseBody } from "@/lib/http";
import { departmentCreateSchema } from "@/domain/schemas";
import { createDepartment, listDepartments } from "@/server/departments";

export const GET = handle(async () => ok(await listDepartments()));

export const POST = handle(async (req: Request) => {
  const input = await parseBody(req, departmentCreateSchema);
  return ok(await createDepartment(input), 201);
});
