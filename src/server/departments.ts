import "server-only";
import type { PoolConnection } from "mysql2/promise";
import { execute, query, withTransaction } from "@/lib/db";
import { conflict, notFound } from "@/lib/errors";
import type { Department } from "@/domain/types";
import type { DepartmentCreateInput, DepartmentUpdateInput } from "@/domain/schemas";
import { recordChange } from "./changes";

interface Row {
  code: string;
  name: string;
  git_team_slug: string | null;
  status: Department["status"];
  member_count: number;
  created_at: string;
  updated_at: string;
}

const SELECT = `SELECT d.*, (SELECT COUNT(*) FROM users u WHERE u.dept_code = d.code AND u.status = 'ACTIVE') AS member_count
                FROM departments d`;

const toDept = (r: Row): Department => ({
  code: r.code,
  name: r.name,
  gitTeamSlug: r.git_team_slug,
  status: r.status,
  memberCount: Number(r.member_count),
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

const payload = ({ memberCount: _a, ...d }: Department) => d;

export async function listDepartments(): Promise<Department[]> {
  return (await query<Row>(`${SELECT} ORDER BY d.code`)).map(toDept);
}

export async function getDepartment(code: string, conn?: PoolConnection): Promise<Department> {
  const [row] = await query<Row>(`${SELECT} WHERE d.code = ?`, [code], conn);
  if (!row) throw notFound(`조직 ${code}`);
  return toDept(row);
}

export async function createDepartment(input: DepartmentCreateInput, actor: string | null = null): Promise<Department> {
  try {
    return await withTransaction(async (conn) => {
      await execute(
        "INSERT INTO departments (code, name, git_team_slug) VALUES (?, ?, ?)",
        [input.code, input.name, input.gitTeamSlug ?? null],
        conn,
      );
      const d = await getDepartment(input.code, conn);
      await recordChange(conn, "DEPARTMENT", d.code, "CREATE", payload(d), actor);
      return d;
    });
  } catch (err) {
    if ((err as { code?: string }).code === "ER_DUP_ENTRY") throw conflict("이미 등록된 조직 코드입니다.", "code");
    throw err;
  }
}

/**
 * 조직 수정. GitHub 팀을 바꿔도 기존 구성원은 자동으로 옮기지 않는다
 * (사용자 화면의 [GitHub 팀 다시 맞추기]로 개별 적용).
 */
export async function updateDepartment(code: string, input: DepartmentUpdateInput, actor: string | null = null): Promise<Department> {
  return withTransaction(async (conn) => {
    const before = await getDepartment(code, conn);
    const fields: Record<string, unknown> = { name: input.name, git_team_slug: input.gitTeamSlug, status: input.status };
    const sets = Object.entries(fields).filter(([, v]) => v !== undefined);
    if (sets.length === 0) return before;
    await execute(
      `UPDATE departments SET ${sets.map(([k]) => `${k} = ?`).join(", ")} WHERE code = ?`,
      [...sets.map(([, v]) => v), code],
      conn,
    );
    const after = await getDepartment(code, conn);
    await recordChange(conn, "DEPARTMENT", code, sets.length === 1 && input.status ? "STATUS" : "UPDATE", payload(after), actor);
    return after;
  });
}

/** 사용자 GitHub 등록에 쓸 조직의 팀 slug */
export async function teamSlugOf(deptCode: string | null): Promise<string | null> {
  if (!deptCode) return null;
  const [row] = await query<{ git_team_slug: string | null; status: string }>(
    "SELECT git_team_slug, status FROM departments WHERE code = ?",
    [deptCode],
  );
  return row && row.status === "ACTIVE" ? row.git_team_slug : null;
}
