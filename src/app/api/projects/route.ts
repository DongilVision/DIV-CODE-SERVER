import { ok, handle, parseBody } from "@/lib/http";
import { projectCreateSchema } from "@/domain/schemas";
import { createProject, listProjects } from "@/server/projects";

export const GET = handle(async (req: Request) => {
  const customerCode = new URL(req.url).searchParams.get("customer") ?? undefined;
  return ok(await listProjects({ customerCode }));
});

export const POST = handle(async (req: Request) => {
  const input = await parseBody(req, projectCreateSchema);
  return ok(await createProject(input), 201);
});
