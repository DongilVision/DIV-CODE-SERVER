import { NextResponse } from "next/server";
import { handle } from "@/lib/http";
import { AppError } from "@/lib/errors";
import { systemConnectInfo } from "@/server/sso/connect";

/** 연동 시스템 공유 DB 접속 정보: GET /api/sso/connect?client_id=sys-builder (로그인 없이 — 보호는 MySQL 계정의 접속 IP 제한) */
export const GET = handle(async (req: Request) => {
  const clientId = new URL(req.url).searchParams.get("client_id");
  if (!clientId) throw new AppError("client_id 가 필요합니다.");
  const info = await systemConnectInfo(clientId);
  console.info(`[sso/connect] ${clientId} 공유 DB 접속 정보를 내줌 (요청 ${req.headers.get("x-forwarded-for") ?? "?"}, 계정 ${info.dbUser}@${info.boundHost})`);
  return NextResponse.json({ data: info }, { headers: { "Cache-Control": "no-store" } });
});
