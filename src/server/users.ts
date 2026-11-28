import "server-only";
import bcrypt from "bcryptjs";
import type { PoolConnection } from "mysql2/promise";
import { execute, query, withTransaction } from "@/lib/db";
import { conflict, notFound } from "@/lib/errors";
import type { User } from "@/domain/types";
import type { UserCreateInput, UserUpdateInput } from "@/domain/schemas";
import { recordChange } from "./changes";
import { revokeUserSessions } from "./auth/session";
import { teamSlugOf } from "./departments";
import { addToTeam, removeFromTeam, type GitTeamResult } from "./integrations/github-team";

interface UserRow {
  emp_no: string;
  name: string;
  email: string | null;
  phone: string | null;
  slack_id: string | null;
  git_id: string | null;
  git_team_slug: string | null;
  git_team_status: User["gitTeamStatus"];
  git_team_message: string | null;
  dept_code: string | null;
  dept_name: string | null;
  status: User["status"];
  role: User["role"];
  created_at: string;
  updated_at: string;
}

// 비밀번호 해시는 목록·화면으로 내보내지 않는다
const SELECT = `SELECT u.emp_no, u.name, u.email, u.phone, u.slack_id, u.git_id, u.git_team_slug, u.git_team_status,
                       u.git_team_message, u.dept_code, d.name AS dept_name, u.status, u.role, u.created_at, u.updated_at
                FROM users u LEFT JOIN departments d ON d.code = u.dept_code`;

const toUser = (r: UserRow): User => ({
  empNo: r.emp_no,
  name: r.name,
  email: r.email,
  phone: r.phone,
  slackId: r.slack_id,
  gitId: r.git_id,
  gitTeamSlug: r.git_team_slug,
  gitTeamStatus: r.git_team_status,
  gitTeamMessage: r.git_team_message,
  deptCode: r.dept_code,
  deptName: r.dept_name,
  status: r.status,
  role: r.role,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

/** 복제·변경 이력에는 외부 연동 진행 상태와 코드서버 권한(role)을 넣지 않는다 */
const replicaPayload = ({ gitTeamSlug: _a, gitTeamStatus: _b, gitTeamMessage: _c, deptName: _d, role: _e, ...u }: User) => u;

export async function listUsers(): Promise<User[]> {
  return (await query<UserRow>(`${SELECT} ORDER BY u.emp_no`)).map(toUser);
}

export async function getUser(empNo: string, conn?: PoolConnection): Promise<User> {
  const [row] = await query<UserRow>(`${SELECT} WHERE u.emp_no = ?`, [empNo], conn);
  if (!row) throw notFound(`사용자 ${empNo}`);
  return toUser(row);
}

/** 중복 키 오류를 어떤 항목이 겹쳤는지 알려 주는 메시지로 바꾼다 */
function duplicateMessage(err: unknown): Error | null {
  const e = err as { code?: string; sqlMessage?: string };
  if (e?.code !== "ER_DUP_ENTRY") return null;
  const msg = e.sqlMessage ?? "";
  if (msg.includes("uk_users_emp_no")) return conflict("이미 등록된 사번입니다.", "empNo");
  if (msg.includes("uk_users_email")) return conflict("다른 사용자가 쓰는 이메일입니다.", "email");
  if (msg.includes("uk_users_slack")) return conflict("다른 사용자에게 연결된 Slack ID입니다.", "slackId");
  if (msg.includes("uk_users_git")) return conflict("다른 사용자에게 연결된 Git ID입니다.", "gitId");
  return conflict("이미 등록된 값입니다.");
}

function foreignKeyMessage(err: unknown): Error | null {
  const e = err as { code?: string };
  if (e?.code === "ER_NO_REFERENCED_ROW_2") return conflict("등록되지 않은 조직 코드입니다. [조직]에서 먼저 등록하세요.", "deptCode");
  return null;
}

/** 등록·초기화 때 넣는 로그인 암호. 화면 안내 문구도 이 값을 쓴다. */
export const DEFAULT_PASSWORD = "1234";

const hashPassword = (plain: string) => bcrypt.hash(plain, 10);

export async function createUser(input: UserCreateInput, actor: string | null = null): Promise<User> {
  let user: User;
  const passwordHash = await hashPassword(DEFAULT_PASSWORD);
  try {
    user = await withTransaction(async (conn) => {
      await execute(
        "INSERT INTO users (emp_no, name, email, phone, slack_id, git_id, dept_code, password_hash) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        [input.empNo, input.name, input.email ?? null, input.phone ?? null, input.slackId ?? null, input.gitId ?? null, input.deptCode ?? null, passwordHash],
        conn,
      );
      const created = await getUser(input.empNo, conn);
      await recordChange(conn, "USER", created.empNo, "CREATE", replicaPayload(created), actor);
      return created;
    });
  } catch (err) {
    throw duplicateMessage(err) ?? foreignKeyMessage(err) ?? err;
  }
  // 외부 호출은 DB 트랜잭션이 끝난 뒤에 한다 (GitHub 가 느리거나 실패해도 등록은 유지)
  return user.gitId ? syncGitTeam(user.empNo) : user;
}

export async function updateUser(empNo: string, input: UserUpdateInput, actor: string | null = null): Promise<User> {
  let before: User;
  let after: User;
  try {
    [before, after] = await withTransaction(async (conn) => {
      const prev = await getUser(empNo, conn);
      const fields: Record<string, unknown> = {
        name: input.name,
        email: input.email,
        phone: input.phone,
        slack_id: input.slackId,
        git_id: input.gitId,
        dept_code: input.deptCode,
        status: input.status,
        role: input.role,
      };
      const sets = Object.entries(fields).filter(([, v]) => v !== undefined);
      if (sets.length === 0) return [prev, prev] as const;
      await execute(
        `UPDATE users SET ${sets.map(([k]) => `${k} = ?`).join(", ")} WHERE emp_no = ?`,
        [...sets.map(([, v]) => v), empNo],
        conn,
      );
      const next = await getUser(empNo, conn);
      const onlyStatus = sets.length === 1 && input.status !== undefined;
      const onlyRole = sets.length === 1 && input.role !== undefined;
      // 코드서버 권한만 바꾼 것은 자식 시스템에 알릴 일이 아니다
      if (!onlyRole) await recordChange(conn, "USER", empNo, onlyStatus ? "STATUS" : "UPDATE", replicaPayload(next), actor);
      return [prev, next] as const;
    });
  } catch (err) {
    throw duplicateMessage(err) ?? foreignKeyMessage(err) ?? err;
  }

  // 중단하면 코드서버 세션을 모두 끊는다 (자식 시스템은 공유 DB 로 1분 안에 따라 끊는다)
  if (before.status === "ACTIVE" && after.status === "DISABLED") await revokeUserSessions(empNo, "DISABLED", actor);

  // Git ID 가 바뀌면 이전 계정을 이전 팀에서 먼저 뺀다
  if (before.gitId && before.gitTeamSlug && before.gitId !== after.gitId) {
    const removed = await removeFromTeam(before.gitTeamSlug, before.gitId);
    await applyGitResult(empNo, removed, removed.status === "FAILED" ? before.gitTeamSlug : null);
  }
  const changed = before.gitId !== after.gitId || before.deptCode !== after.deptCode || before.status !== after.status;
  return changed ? syncGitTeam(empNo) : getUser(empNo);
}

/** 로그인 암호를 초기 암호(DEFAULT_PASSWORD)로 되돌린다 */
export async function resetPassword(empNo: string, actor: string | null = null): Promise<User> {
  const passwordHash = await hashPassword(DEFAULT_PASSWORD);
  return withTransaction(async (conn) => {
    const res = await execute("UPDATE users SET password_hash = ? WHERE emp_no = ?", [passwordHash, empNo], conn);
    if (res.affectedRows === 0) throw notFound(`사용자 ${empNo}`);
    const user = await getUser(empNo, conn);
    return user;
  }).then(async (user) => {
    // 초기화하면 지금 로그인돼 있는 세션도 끝낸다
    await revokeUserSessions(empNo, "PASSWORD_RESET", actor);
    return user;
  });
}

/**
 * GitHub 팀을 사용자 상태에 맞춘다.
 *  - 재직 + Git ID + 소속 조직에 팀 지정 → 그 팀에 등록 (조직이 바뀌었으면 이전 팀에서 제외)
 *  - 중단 → 등록돼 있던 팀에서 제외
 */
export async function syncGitTeam(empNo: string): Promise<User> {
  const user = await getUser(empNo);
  if (!user.gitId) {
    await applyGitResult(empNo, { status: "NONE", message: null }, null);
    return getUser(empNo);
  }

  const desired = user.status === "ACTIVE" ? await teamSlugOf(user.deptCode) : null;

  if (user.gitTeamSlug && user.gitTeamSlug !== desired) {
    const removed = await removeFromTeam(user.gitTeamSlug, user.gitId);
    if (removed.status === "FAILED" || !desired) {
      await applyGitResult(empNo, removed, removed.status === "REMOVED" ? null : user.gitTeamSlug);
      return getUser(empNo);
    }
  }

  if (desired) {
    const added = await addToTeam(desired, user.gitId);
    await applyGitResult(empNo, added, added.status === "ACTIVE" || added.status === "PENDING" ? desired : null);
  } else if (user.status === "ACTIVE") {
    const reason = user.deptCode ? "소속 조직에 GitHub 팀이 지정되지 않았습니다" : "소속 조직이 없습니다";
    await applyGitResult(empNo, { status: "SKIPPED", message: reason }, null);
  } else if (!user.gitTeamSlug) {
    await applyGitResult(empNo, { status: "NONE", message: null }, null);
  }
  return getUser(empNo);
}

async function applyGitResult(empNo: string, r: GitTeamResult, teamSlug: string | null) {
  await execute(
    `UPDATE users SET git_team_status = ?, git_team_message = ?, git_team_slug = ?, git_team_synced_at = CURRENT_TIMESTAMP(3)
     WHERE emp_no = ?`,
    [r.status, r.message, teamSlug, empNo],
  );
}
