import { ok, handle, parseBody } from "@/lib/http";
import { departmentUpdateSchema } from "@/domain/schemas";
import { getDepartment, updateDepartment } from "@/server/departments";

type Ctx = { params: Promise<{ code: string }> };

export const GET = handle(async (_req: Request, { params }: Ctx) => ok(await getDepartment((await params).code)));

export const PATCH = handle(async (req: Request, { params }: Ctx) => {
  const input = await parseBody(req, departmentUpdateSchema);
  return ok(await updateDepartment((await params).code, input));
});
