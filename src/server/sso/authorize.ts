import "server-only";
import { randomBytes } from "node:crypto";
import type { SessionUser } from "@/domain/types";
import { recordSsoEvent } from "@/server/auth/events";
import { getAuthSettings } from "@/server/auth/settings";
import type { ClientInfo } from "@/server/auth/session";
import { getSystemSso } from "@/server/systems";
import { signJwt } from "./keys";

export type AuthorizeResult =
  | { kind: "redirect"; location: string }
  | { kind: "login" }
  | { kind: "error"; status: number; message: string };

/** 토큰의 iss = 코드서버 주소. CODESERVER_PUBLIC_URL 이 없으면 요청이 들어온 주소 */
export function issuer(requestOrigin: string): string {
  return (process.env.CODESERVER_PUBLIC_URL || requestOrigin).replace(/\/+$/, "");
}

/**
 * GET /sso/authorize 의 판단 (docs/심플SSO설계.txt 5-2).
 * 시스템 · redirect_uri 를 확인하기 전에는 절대 되돌려 보내지 않는다 (토큰을 엉뚱한 곳으로 보내지 않게).
 */
export async function authorize(
  p: { clientId: string | null; redirectUri: string | null; state: string | null },
  user: SessionUser | null,
  client: ClientInfo,
  origin: string,
): Promise<AuthorizeResult> {
  const base = { event: "TOKEN_ISSUE" as const, clientId: p.clientId?.slice(0, 40) ?? null, empNo: user?.empNo ?? null, ip: client.ip, userAgent: client.userAgent };
  const fail = async (reason: string, message: string, status = 400): Promise<AuthorizeResult> => {
    await recordSsoEvent({ ...base, result: "FAIL", reason, sessionRef: user?.sessionRef, detail: { redirectUri: p.redirectUri?.slice(0, 300) ?? null } });
    return { kind: "error", status, message };
  };

  const system = p.clientId ? await getSystemSso(p.clientId).catch(() => null) : null;
  if (!system || system.status !== "ACTIVE") return fail("UNKNOWN_CLIENT", "등록되지 않았거나 중단된 시스템입니다.");
  if (!p.redirectUri || !system.redirectUris.includes(p.redirectUri)) {
    return fail("BAD_REDIRECT", "이 시스템에 등록되지 않은 돌아갈 주소입니다. 코드서버 [설정 › 연동 시스템] 에서 등록하세요.");
  }
  if (!p.state || p.state.length > 128) return fail("BAD_STATE", "잘못된 로그인 요청입니다 (state).");
  if (!user) return { kind: "login" };

  const settings = await getAuthSettings();
  const tokenTtlSec = system.ssoTokenTtlSec ?? settings.ssoTokenTtlSec;
  const sessionTtlSec = (system.sessionTtlMin ?? settings.systemSessionTtlMin) * 60;
  const now = Math.floor(Date.now() / 1000);
  const jti = randomBytes(16).toString("hex");
  const claims: Record<string, unknown> = {
    iss: issuer(origin),
    aud: system.clientId,
    sub: user.empNo,
    name: user.name,
    ...(user.email ? { email: user.email } : {}),
    ...(user.deptCode ? { dept: user.deptCode } : {}),
    iat: now,
    exp: now + tokenTtlSec,
    sst: sessionTtlSec,
    jti,
    sid: user.sessionRef,
  };
  const token = await signJwt(claims);
  await recordSsoEvent({ ...base, result: "OK", jti, sessionRef: user.sessionRef, detail: { tokenTtlSec, sessionTtlSec } });

  const url = new URL(p.redirectUri);
  url.searchParams.set("token", token);
  url.searchParams.set("state", p.state);
  return { kind: "redirect", location: url.toString() };
}

/** /sso/logout?return= 의 돌아갈 곳: 등록된 redirect_uri 와 같은 호스트일 때만 */
export async function logoutReturn(returnUrl: string | null, listAllRedirects: () => Promise<string[]>): Promise<string | null> {
  if (!returnUrl) return null;
  let target: URL;
  try {
    target = new URL(returnUrl);
  } catch {
    return null;
  }
  const hosts = new Set(
    (await listAllRedirects()).flatMap((u) => {
      try {
        return [new URL(u).origin];
      } catch {
        return [];
      }
    }),
  );
  return hosts.has(target.origin) ? target.toString() : null;
}
