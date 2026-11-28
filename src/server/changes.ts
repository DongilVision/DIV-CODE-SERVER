import "server-only";
import type { PoolConnection } from "mysql2/promise";
import { execute, query } from "@/lib/db";
import type { ChangeEvent } from "@/domain/types";

export type EntityType = "CUSTOMER" | "PROJECT" | "DERIVED_CODE" | "USER" | "DEPARTMENT" | "URL_REWRITE";
export type ChangeAction = ChangeEvent["action"];

/** 마스터 변경을 기록하고 새 데이터 버전을 돌려준다 (같은 트랜잭션에서 호출) */
export async function recordChange(
  conn: PoolConnection,
  entityType: EntityType,
  entityCode: string,
  action: ChangeAction,
  payload: unknown,
  actor: string | null = null,
): Promise<number> {
  const res = await execute(
    "INSERT INTO change_events (entity_type, entity_code, action, payload, actor) VALUES (?, ?, ?, ?, ?)",
    [entityType, entityCode, action, JSON.stringify(payload), actor],
    conn,
  );
  return Number(res.insertId);
}

interface ChangeRow {
  version: number;
  entity_type: string;
  entity_code: string;
  action: ChangeAction;
  payload: unknown;
  actor: string | null;
  created_at: string;
}

const toEvent = (r: ChangeRow): ChangeEvent => ({
  version: Number(r.version),
  entityType: r.entity_type,
  entityCode: r.entity_code,
  action: r.action,
  payload: typeof r.payload === "string" ? JSON.parse(r.payload) : r.payload,
  actor: r.actor,
  createdAt: r.created_at,
});

export async function currentVersion(): Promise<number> {
  const [row] = await query<{ v: number | null }>("SELECT MAX(version) AS v FROM change_events");
  return Number(row?.v ?? 0);
}

/** since 이후의 변경분 (자식 시스템 증분 복제용) */
export async function listChangesSince(since: number, limit = 500): Promise<ChangeEvent[]> {
  const rows = await query<ChangeRow>(
    "SELECT * FROM change_events WHERE version > ? ORDER BY version ASC LIMIT ?",
    [since, limit],
  );
  return rows.map(toEvent);
}

export async function listRecentChanges(limit = 10): Promise<ChangeEvent[]> {
  const rows = await query<ChangeRow>("SELECT * FROM change_events ORDER BY version DESC LIMIT ?", [limit]);
  return rows.map(toEvent);
}
