import { ok, handle } from "@/lib/http";
import { resetPassword } from "@/server/users";

/** 로그인 암호를 초기 암호로 되돌림: POST /api/users/{empNo}/password-reset */
export const POST = handle(async (_req: Request, { params }: { params: Promise<{ empNo: string }> }) =>
  ok(await resetPassword((await params).empNo)),
);
