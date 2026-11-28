import { ok, handle } from "@/lib/http";
import { syncGitTeam } from "@/server/users";

/** GitHub 팀 등록을 다시 시도: POST /api/users/{empNo}/git-team */
export const POST = handle(async (_req: Request, { params }: { params: Promise<{ empNo: string }> }) =>
  ok(await syncGitTeam((await params).empNo)),
);
