import "server-only";
import { query, execute } from "@/lib/db";
import { conflict, notFound } from "@/lib/errors";
import type { SystemReplica, SystemSso } from "@/domain/types";
import type { SystemUpdateInput } from "@/domain/schemas";
import { recordSsoEvent } from "./auth/events";

interface Row {
  client_id: string;
  name: string;
  status: SystemReplica["status"];
  applied_version: number | null;
  reported_at: string | null;
  redirect_uris: unknown;
  db_ready: number;
}

/** 대시보드에서 앞에 놓는 시스템 (나머지는 등록 순) */
const FIRST = ["sys-builder"];

/** 첫 번째 돌아갈 주소의 출처 = 그 시스템 첫 화면 */
function homeUrlOf(redirectUris: unknown): string | null {
  const raw = typeof redirectUris === "string" ? JSON.parse(redirectUris) : redirectUris;
  const first = Array.isArray(raw) ? raw.find((u): u is string => typeof u === "string") : undefined;
  if (!first) return null;
  try {
    return new URL(first).origin;
  } catch {
    return null;
  }
}

/** 연동 시스템과 각 시스템이 마지막으로 적용한 데이터 버전 */
export async function listSystems(): Promise<SystemReplica[]> {
  const rows = await query<Row>(
    `SELECT s.client_id, s.name, s.status, s.redirect_uris, s.db_user IS NOT NULL AS db_ready, r.applied_version, r.reported_at
     FROM systems s LEFT JOIN replica_status r ON r.system_id = s.id
     ORDER BY s.id`,
  );
  const rank = (id: string) => (FIRST.includes(id) ? FIRST.indexOf(id) : FIRST.length);
  rows.sort((a, b) => rank(a.client_id) - rank(b.client_id)); // 안정 정렬: 같은 순위는 등록 순
  return rows.map((r) => {
    const homeUrl = homeUrlOf(r.redirect_uris);
    return {
      clientId: r.client_id,
      name: r.name,
      status: r.status,
      appliedVersion: r.applied_version === null ? null : Number(r.applied_version),
      reportedAt: r.reported_at,
      homeUrl,
      linked: homeUrl !== null && Number(r.db_ready) === 1,
    };
  });
}

/** 자식 시스템이 적용한 버전을 보고한다 (버전은 뒤로 가지 않는다) */
export async function reportApplied(clientId: string, version: number): Promise<void> {
  const [sys] = await query<{ id: number }>("SELECT id FROM systems WHERE client_id = ?", [clientId]);
  if (!sys) throw notFound(`연동 시스템 ${clientId}`);
  await execute(
    `INSERT INTO replica_status (system_id, applied_version, reported_at) VALUES (?, ?, CURRENT_TIMESTAMP(3))
     ON DUPLICATE KEY UPDATE applied_version = GREATEST(applied_version, VALUES(applied_version)), reported_at = CURRENT_TIMESTAMP(3)`,
    [sys.id, version],
  );
}

// ── SSO 설정 (docs/심플SSO설계.txt 5-5 · 5-7) ─────────────────────────────
interface SsoRow {
  client_id: string;
  name: string;
  status: SystemSso["status"];
  redirect_uris: unknown;
  sso_token_ttl_sec: number | null;
  session_ttl_min: number | null;
  db_user: string | null;
  db_host: string | null;
  db_ready: number;
}

const toSso = (r: SsoRow): SystemSso => {
  const raw = typeof r.redirect_uris === "string" ? JSON.parse(r.redirect_uris) : r.redirect_uris;
  return {
    clientId: r.client_id,
    name: r.name,
    status: r.status,
    redirectUris: Array.isArray(raw) ? raw.filter((u): u is string => typeof u === "string") : [],
    ssoTokenTtlSec: r.sso_token_ttl_sec === null ? null : Number(r.sso_token_ttl_sec),
    sessionTtlMin: r.session_ttl_min === null ? null : Number(r.session_ttl_min),
    dbUser: r.db_user,
    dbHost: r.db_host,
    dbReady: Boolean(Number(r.db_ready)),
  };
};

const SSO_SELECT =
  "SELECT client_id, name, status, redirect_uris, sso_token_ttl_sec, session_ttl_min, db_user, db_host, db_password IS NOT NULL AS db_ready FROM systems";

export async function listSystemSso(): Promise<SystemSso[]> {
  return (await query<SsoRow>(`${SSO_SELECT} ORDER BY id`)).map(toSso);
}

export async function getSystemSso(clientId: string): Promise<SystemSso> {
  const [row] = await query<SsoRow>(`${SSO_SELECT} WHERE client_id = ?`, [clientId]);
  if (!row) throw notFound(`연동 시스템 ${clientId}`);
  return toSso(row);
}

/** 연동 시스템의 이름 · 상태 · 돌아갈 주소 · 유효기간 · 공유 DB 계정을 바꾼다. 유효기간이 바뀌면 SETTING_CHANGE 기록 */
export async function updateSystem(clientId: string, input: SystemUpdateInput, actor: string | null): Promise<SystemSso> {
  const before = await getSystemSso(clientId);
  const fields: Record<string, unknown> = {
    name: input.name,
    status: input.status,
    redirect_uris: input.redirectUris === undefined ? undefined : JSON.stringify([...new Set(input.redirectUris)]),
    sso_token_ttl_sec: input.ssoTokenTtlSec,
    session_ttl_min: input.sessionTtlMin,
    db_user: input.dbUser,
  };
  const sets = Object.entries(fields).filter(([, v]) => v !== undefined);
  if (sets.length > 0) {
    try {
      await execute(`UPDATE systems SET ${sets.map(([k]) => `${k} = ?`).join(", ")} WHERE client_id = ?`, [...sets.map(([, v]) => v), clientId]);
    } catch (err) {
      if ((err as { code?: string }).code === "ER_DUP_ENTRY") throw conflict("다른 시스템이 쓰는 DB 계정입니다.", "dbUser");
      throw err;
    }
  }
  for (const [field, key] of [["ssoTokenTtlSec", "sso_token_ttl_sec"], ["sessionTtlMin", "session_ttl_min"]] as const) {
    const v = input[field];
    if (v !== undefined && v !== before[field]) {
      await recordSsoEvent({ event: "SETTING_CHANGE", result: "OK", clientId, empNo: actor, detail: { key, from: before[field], to: v } });
    }
  }
  return getSystemSso(clientId);
}
