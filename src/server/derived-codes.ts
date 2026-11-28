import "server-only";
import type { PoolConnection } from "mysql2/promise";
import { execute, query, withTransaction } from "@/lib/db";
import { AppError, conflict, notFound } from "@/lib/errors";
import { formatDerivedCode, nextFreeSuffix } from "@/domain/codes";
import type { DerivedCode } from "@/domain/types";
import type { DerivedCreateInput, DerivedUpdateInput } from "@/domain/schemas";
import { recordChange } from "./changes";

interface DerivedRow {
  code: string;
  project_code: string;
  suffix: string;
  name: string;
  status: DerivedCode["status"];
  memo: string | null;
  created_at: string;
  updated_at: string;
}

const SELECT = `
  SELECT d.*, p.code AS project_code
  FROM derived_codes d JOIN projects p ON p.id = d.project_id`;

const toDerived = (r: DerivedRow): DerivedCode => ({
  code: r.code,
  projectCode: r.project_code,
  suffix: r.suffix,
  name: r.name,
  status: r.status,
  memo: r.memo,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

export async function listDerivedCodes(projectCode?: string): Promise<DerivedCode[]> {
  const rows = projectCode
    ? await query<DerivedRow>(`${SELECT} WHERE p.code = ? ORDER BY d.code`, [projectCode])
    : await query<DerivedRow>(`${SELECT} ORDER BY d.code`);
  return rows.map(toDerived);
}

export async function getDerivedCode(code: string, conn?: PoolConnection): Promise<DerivedCode> {
  const [row] = await query<DerivedRow>(`${SELECT} WHERE d.code = ?`, [code], conn);
  if (!row) throw notFound(`파생 코드 ${code}`);
  return toDerived(row);
}

/**
 * 파생 코드(PYYSSS-TT)를 발급한다.
 * suffix 를 주면 그 접미어로, 없으면 AA부터 비어 있는 첫 접미어로 발급한다.
 * 프로젝트 행을 잠가 같은 프로젝트의 동시 발급을 직렬화한다.
 */
export async function createDerivedCode(
  projectCode: string,
  input: DerivedCreateInput,
  actor: string | null = null,
): Promise<DerivedCode> {
  return withTransaction(async (conn) => {
    const [project] = await query<{ id: number; status: string }>(
      "SELECT id, status FROM projects WHERE code = ? FOR UPDATE",
      [projectCode],
      conn,
    );
    if (!project) throw notFound(`프로젝트 ${projectCode}`);
    if (project.status === "CLOSED") throw new AppError("종료된 프로젝트에는 파생 코드를 만들 수 없습니다.", 409, "CONFLICT");

    const used = await query<{ suffix: string }>("SELECT suffix FROM derived_codes WHERE project_id = ?", [project.id], conn);
    const usedSet = new Set(used.map((u) => u.suffix));
    let suffix = input.suffix;
    if (suffix) {
      if (usedSet.has(suffix)) throw conflict(`${formatDerivedCode(projectCode, suffix)} 는 이미 발급된 코드입니다.`, "suffix");
    } else {
      suffix = nextFreeSuffix(usedSet);
    }
    const code = formatDerivedCode(projectCode, suffix);
    await execute(
      "INSERT INTO derived_codes (code, project_id, suffix, name, memo) VALUES (?, ?, ?, ?, ?)",
      [code, project.id, suffix, input.name, input.memo ?? null],
      conn,
    );
    const derived = await getDerivedCode(code, conn);
    await recordChange(conn, "DERIVED_CODE", code, "CREATE", derived, actor);
    return derived;
  });
}

export async function updateDerivedCode(code: string, input: DerivedUpdateInput, actor: string | null = null): Promise<DerivedCode> {
  return withTransaction(async (conn) => {
    const before = await getDerivedCode(code, conn);
    const fields: Record<string, unknown> = { name: input.name, status: input.status, memo: input.memo };
    const sets = Object.entries(fields).filter(([, v]) => v !== undefined);
    if (sets.length === 0) return before;
    await execute(
      `UPDATE derived_codes SET ${sets.map(([k]) => `${k} = ?`).join(", ")} WHERE code = ?`,
      [...sets.map(([, v]) => v), code],
      conn,
    );
    const after = await getDerivedCode(code, conn);
    const onlyStatus = sets.length === 1 && input.status !== undefined;
    await recordChange(conn, "DERIVED_CODE", code, onlyStatus ? "STATUS" : "UPDATE", after, actor);
    return after;
  });
}
