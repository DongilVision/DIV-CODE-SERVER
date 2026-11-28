import { ok, handle, parseBody } from "@/lib/http";
import { projectUpdateSchema } from "@/domain/schemas";
import { getProject, updateProject } from "@/server/projects";

type Ctx = { params: Promise<{ code: string }> };

export const GET = handle(async (_req: Request, { params }: Ctx) => ok(await getProject((await params).code)));

export const PATCH = handle(async (req: Request, { params }: Ctx) => {
  const input = await parseBody(req, projectUpdateSchema);
  return ok(await updateProject((await params).code, input));
});
