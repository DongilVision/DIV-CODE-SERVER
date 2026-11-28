import "server-only";
import { timingSafeEqual } from "node:crypto";
import { AppError } from "@/lib/errors";

/**
 * 자식 시스템 복제 API(/api/sync/*) 접근 확인.
 * CODESERVER_SYNC_TOKEN 을 설정하면 `Authorization: Bearer <토큰>` 이 같아야 한다 (응답에 암호 해시가 들어 있다).
 * 비워 두면 1단계처럼 열어 둔다 — 운영에서는 반드시 설정한다.
 */
export function requireSyncToken(req: Request): void {
  const expected = process.env.CODESERVER_SYNC_TOKEN;
  if (!expected) return;
  const got = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  const a = Buffer.from(got);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    throw new AppError("복제 토큰이 맞지 않습니다.", 401, "UNAUTHORIZED");
  }
}
