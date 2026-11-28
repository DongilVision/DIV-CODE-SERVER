import "server-only";
import type { PoolConnection } from "mysql2/promise";
import { execute, query, withTransaction } from "@/lib/db";
import { AppError, notFound } from "@/lib/errors";
import { CodeRuleError, currentYearKST, formatProjectCode, PROJECT_SEQ_MAX, yearToYY } from "@/domain/codes";
import type { Project } from "@/domain/types";
import type { ProjectCreateInput, ProjectUpdateInput } from "@/domain/schemas";
import { reserveNext } from "./sequences";
import { recordChange } from "./changes";

interface ProjectRow {
  id: number;
  code: string;
  customer_code: string;
  customer_name: string;
  name: string;
  pm_emp_no: string | null;
  start_date: string | null;
  end_date: string | null;
  status: Project["status"];
  memo: string | null;
  derived_count: number;
  created_at: string;
  updated_at: string;
}

const SELECT = `
  SELECT p.*, c.code AS customer_code, c.name AS customer_name,
         (SELECT COUNT(*) FROM derived_codes d WHERE d.project_id = p.id) AS derived_count
  FROM projects p JOIN customers c ON c.id = p.customer_id`;

const toProject = (r: ProjectRow): Project => ({
  code: r.code,
  customerCode: r.customer_code,
  customerName: r.customer_name,
  name: r.name,
  pmEmpNo: r.pm_emp_no,
  startDate: r.start_date,
  endDate: r.end_date,
  status: r.status,
  memo: r.memo,
  derivedCount: Number(r.derived_count),
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

export async function listProjects(filter: { customerCode?: string } = {}): Promise<Project[]> {
  const rows = filter.customerCode
    ? await query<ProjectRow>(`${SELECT} WHERE c.code = ? ORDER BY p.code DESC`, [filter.customerCode])
    : await query<ProjectRow>(`${SELECT} ORDER BY p.code DESC`);
  return rows.map(toProject);
}

export async function getProject(code: string, conn?: PoolConnection): Promise<Project> {
  const [row] = await query<ProjectRow>(`${SELECT} WHERE p.code = ?`, [code], conn);
  if (!row) throw notFound(`프로젝트 ${code}`);
  return toProject(row);
}

/** 프로젝트 코드(PYYSSS)를 연도별 일련번호로 발급하고 프로젝트를 등록한다 */
export async function createProject(input: ProjectCreateInput, actor: string | null = null): Promise<Project> {
  const year = input.year ?? currentYearKST();
  const yy = yearToYY(year);
  return withTransaction(async (conn) => {
    const [customer] = await query<{ id: number; status: string }>(
      "SELECT id, status FROM customers WHERE code = ? FOR UPDATE",
      [input.customerCode],
      conn,
    );
    if (!customer) throw notFound(`고객사 ${input.customerCode}`);
    if (customer.status === "CLOSED") throw new AppError("종료된 고객사에는 프로젝트를 만들 수 없습니다.", 409, "CONFLICT");

    const seq = await reserveNext(conn, `PROJECT:${yy}`, PROJECT_SEQ_MAX, () =>
      new CodeRuleError(`20${yy}년 프로젝트 코드(최대 ${PROJECT_SEQ_MAX}개)가 모두 소진되었습니다.`),
    );
    const code = formatProjectCode(year, seq);
    await execute(
      `INSERT INTO projects (code, customer_id, name, pm_emp_no, start_date, end_date, status, memo)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        code,
        customer.id,
        input.name,
        input.pmEmpNo ?? null,
        input.startDate ?? null,
        input.endDate ?? null,
        input.status ?? "PLANNED",
        input.memo ?? null,
      ],
      conn,
    );
    const project = await getProject(code, conn);
    await recordChange(conn, "PROJECT", code, "CREATE", snapshot(project), actor);
    return project;
  });
}

export async function updateProject(code: string, input: ProjectUpdateInput, actor: string | null = null): Promise<Project> {
  return withTransaction(async (conn) => {
    const before = await getProject(code, conn);
    const start = input.startDate === undefined ? before.startDate : input.startDate;
    const end = input.endDate === undefined ? before.endDate : input.endDate;
    if (start && end && start > end) throw new AppError("종료일은 시작일 이후여야 합니다.", 422, "VALIDATION");

    const fields: Record<string, unknown> = {
      name: input.name,
      pm_emp_no: input.pmEmpNo,
      start_date: input.startDate,
      end_date: input.endDate,
      status: input.status,
      memo: input.memo,
    };
    const sets = Object.entries(fields).filter(([, v]) => v !== undefined);
    if (sets.length === 0) return before;
    await execute(
      `UPDATE projects SET ${sets.map(([k]) => `${k} = ?`).join(", ")} WHERE code = ?`,
      [...sets.map(([, v]) => v), code],
      conn,
    );
    const after = await getProject(code, conn);
    const onlyStatus = sets.length === 1 && input.status !== undefined;
    await recordChange(conn, "PROJECT", code, onlyStatus ? "STATUS" : "UPDATE", snapshot(after), actor);
    return after;
  });
}

function snapshot(p: Project) {
  const { derivedCount: _a, customerName: _b, ...rest } = p;
  return rest;
}
