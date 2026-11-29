import "server-only";
import { execute, query, withTransaction } from "@/lib/db";
import { AppError, notFound } from "@/lib/errors";
import type { Memo, MemoPriority } from "@/domain/types";
import type { MemoCreateInput, MemoUpdateInput } from "@/domain/schemas";

interface Row {
  id: number;
  title: string;
  content: string;
  priority: MemoPriority;
  starred: number;
  project_code: string | null;
  project_name: string | null;
  progress: number;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

const COLS =
  "m.id, m.title, m.content, m.priority, m.starred, m.project_code, p.name AS project_name, m.progress, m.sort_order, m.created_at, m.updated_at";
const FROM = "memos m LEFT JOIN projects p ON p.code = m.project_code";

const toMemo = (r: Row): Memo => ({
  id: Number(r.id),
  title: r.title,
  content: r.content,
  priority: r.priority,
  starred: Boolean(Number(r.starred)),
  projectCode: r.project_code,
  projectName: r.project_name,
  progress: Number(r.progress),
  sortOrder: Number(r.sort_order),
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

/** 메모는 본인 것만 다룬다. 사번이 없으면(세션 없음) 거절 */
function owner(empNo: string | null): string {
  if (!empNo) throw new AppError("로그인이 필요합니다.", 401, "UNAUTHORIZED");
  return empNo;
}

export async function listMemos(empNo: string | null): Promise<Memo[]> {
  const rows = await query<Row>(`SELECT ${COLS} FROM ${FROM} WHERE m.emp_no = ? ORDER BY m.sort_order, m.id`, [owner(empNo)]);
  return rows.map(toMemo);
}

async function getMemo(emp: string, id: number): Promise<Memo> {
  const [row] = await query<Row>(`SELECT ${COLS} FROM ${FROM} WHERE m.id = ? AND m.emp_no = ?`, [id, emp]);
  if (!row) throw notFound("메모");
  return toMemo(row);
}

/** 고른 프로젝트가 있는지 (없으면 필드 오류) */
async function checkProject(code: string | null | undefined): Promise<void> {
  if (!code) return;
  const [p] = await query<{ code: string }>("SELECT code FROM projects WHERE code = ?", [code]);
  if (!p) throw new AppError(`프로젝트 ${code} 이(가) 없습니다.`, 422, "VALIDATION", "projectCode");
}

/** 새 메모는 맨 앞에 놓는다 */
export async function createMemo(empNo: string | null, input: MemoCreateInput): Promise<Memo> {
  const emp = owner(empNo);
  await checkProject(input.projectCode);
  const [m] = await query<{ first: number | null }>("SELECT MIN(sort_order) AS first FROM memos WHERE emp_no = ?", [emp]);
  const order = m?.first === null || m?.first === undefined ? 0 : Number(m.first) - 1;
  const res = await execute(
    "INSERT INTO memos (emp_no, title, content, priority, starred, project_code, progress, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    [emp, input.title, input.content, input.priority, input.starred ? 1 : 0, input.projectCode, input.progress, order],
  );
  return getMemo(emp, Number(res.insertId));
}

export async function updateMemo(empNo: string | null, id: number, input: MemoUpdateInput): Promise<Memo> {
  const emp = owner(empNo);
  await getMemo(emp, id);
  await checkProject(input.projectCode);
  const sets: string[] = [];
  const params: unknown[] = [];
  if (input.title !== undefined) (sets.push("title = ?"), params.push(input.title));
  if (input.content !== undefined) (sets.push("content = ?"), params.push(input.content));
  if (input.priority !== undefined) (sets.push("priority = ?"), params.push(input.priority));
  if (input.starred !== undefined) (sets.push("starred = ?"), params.push(input.starred ? 1 : 0));
  if (input.projectCode !== undefined) (sets.push("project_code = ?"), params.push(input.projectCode));
  if (input.progress !== undefined) (sets.push("progress = ?"), params.push(input.progress));
  if (sets.length) await execute(`UPDATE memos SET ${sets.join(", ")} WHERE id = ? AND emp_no = ?`, [...params, id, emp]);
  return getMemo(emp, id);
}

export async function deleteMemo(empNo: string | null, id: number): Promise<void> {
  const emp = owner(empNo);
  const res = await execute("DELETE FROM memos WHERE id = ? AND emp_no = ?", [id, emp]);
  if (!res.affectedRows) throw notFound("메모");
}

/**
 * 손으로 정한 순서를 저장한다. ids 는 내 메모 전부를 원하는 순서대로.
 * 빠진 메모(다른 창에서 막 만든 것 등)는 뒤에 원래 순서대로 붙인다. 남의 메모 id 는 무시된다.
 */
export async function reorderMemos(empNo: string | null, ids: number[]): Promise<Memo[]> {
  const emp = owner(empNo);
  await withTransaction(async (conn) => {
    const [rows] = await conn.query("SELECT id FROM memos WHERE emp_no = ? ORDER BY sort_order, id FOR UPDATE", [emp]);
    const mine = (rows as { id: number }[]).map((r) => Number(r.id));
    const set = new Set(mine);
    const seen = new Set<number>();
    const ordered = ids.filter((id) => set.has(id) && !seen.has(id) && (seen.add(id), true));
    for (const id of mine) if (!seen.has(id)) ordered.push(id);
    for (let i = 0; i < ordered.length; i++) {
      await conn.query("UPDATE memos SET sort_order = ?, updated_at = updated_at WHERE id = ? AND emp_no = ?", [i, ordered[i], emp]);
    }
  });
  return listMemos(emp);
}
