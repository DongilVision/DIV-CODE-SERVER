import { ok, handle } from "@/lib/http";
import { listSystemSso } from "@/server/systems";

/** 연동 시스템 SSO 설정 목록: GET /api/sso/systems (관리자) */
export const GET = handle(async () => ok(await listSystemSso()));
