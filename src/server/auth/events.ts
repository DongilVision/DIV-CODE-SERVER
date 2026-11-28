import "server-only";
import { execute, query } from "@/lib/db";

/** SSO 기록 사건 (docs/심플SSO설계.txt 5-6). SYSTEM_* 은 자식 시스템이 공유 DB 에 직접 쓴다 */
export type SsoEventType =
  | "LOGIN"
  | "LOGOUT"
  | "SESSION_REVOKE"
  | "TOKEN_ISSUE"
  | "SETTING_CHANGE"
  | "SYSTEM_LOGIN"
  | "SYSTEM_LOGOUT"
  | "SYSTEM_REVOKE";

export interface SsoEventInput {
  event: SsoEventType;
  result: "OK" | "FAIL";
  reason?: string | null;
  clientId?: string | null;
  empNo?: string | null;
  jti?: string | null;
  sessionRef?: string | null;
  ip?: string | null;
  userAgent?: string | null;
  detail?: Record<string, unknown> | null;
}

/**
 * SSO 기록을 남긴다. 기록을 못 남겨도 로그인 자체는 막지 않는다 (콘솔에 남긴다).
 * 암호 · 토큰 원문은 절대 넣지 않는다.
 */
export async function recordSsoEvent(e: SsoEventInput): Promise<void> {
  try {
    await execute(
      `INSERT IGNORE INTO sso_events
         (occurred_at, event, result, reason, client_id, emp_no, jti, session_ref, ip, user_agent, detail)
       VALUES (CURRENT_TIMESTAMP(3), ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        e.event,
        e.result,
        e.reason ?? null,
        e.clientId ?? null,
        e.empNo ?? null,
        e.jti ?? null,
        e.sessionRef ?? null,
        e.ip ?? null,
        e.userAgent ? e.userAgent.slice(0, 255) : null,
        e.detail ? JSON.stringify(e.detail) : null,
      ],
    );
  } catch (err) {
    console.error("SSO 기록을 남기지 못했습니다", e.event, err);
  }
}

export interface SsoEventRow {
  id: number;
  occurredAt: string;
  event: SsoEventType;
  result: "OK" | "FAIL";
  reason: string | null;
  clientId: string | null;
  empNo: string | null;
  jti: string | null;
  sessionRef: string | null;
  ip: string | null;
  detail: unknown;
}

/** 최근 SSO 기록 (관리자 조회용) */
export async function listSsoEvents(opts: { empNo?: string; clientId?: string; limit?: number } = {}): Promise<SsoEventRow[]> {
  const where: string[] = [];
  const params: unknown[] = [];
  if (opts.empNo) {
    where.push("emp_no = ?");
    params.push(opts.empNo);
  }
  if (opts.clientId) {
    where.push("client_id = ?");
    params.push(opts.clientId);
  }
  const limit = Math.min(Math.max(opts.limit ?? 100, 1), 1000);
  const rows = await query<{
    id: number;
    occurred_at: string;
    event: SsoEventType;
    result: "OK" | "FAIL";
    reason: string | null;
    client_id: string | null;
    emp_no: string | null;
    jti: string | null;
    session_ref: string | null;
    ip: string | null;
    detail: unknown;
  }>(
    `SELECT id, occurred_at, event, result, reason, client_id, emp_no, jti, session_ref, ip, detail
     FROM sso_events ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
     ORDER BY id DESC LIMIT ${limit}`,
    params,
  );
  return rows.map((r) => ({
    id: Number(r.id),
    occurredAt: r.occurred_at,
    event: r.event,
    result: r.result,
    reason: r.reason,
    clientId: r.client_id,
    empNo: r.emp_no,
    jti: r.jti,
    sessionRef: r.session_ref,
    ip: r.ip,
    detail: typeof r.detail === "string" ? JSON.parse(r.detail) : r.detail,
  }));
}
