import "server-only";
import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { execute, query } from "@/lib/db";
import { AppError } from "@/lib/errors";
import type { SessionUser, UserRole } from "@/domain/types";
import { recordSsoEvent } from "./events";
import { getAuthSettings } from "./settings";
import { isSpecialUser } from "@/domain/special";

/** 코드서버 세션 쿠키 (docs/심플SSO설계.txt 5-1) */
export const SESSION_COOKIE = "cs_session";

const sha256 = (v: string) => createHash("sha256").update(v).digest("hex");
const refOf = (hash: string) => hash.slice(0, 16);

/** CODESERVER_ADMINS=E26001,E26002 — 처음 관리자 (DB 의 role 과 함께 본다) */
function envAdmins(): Set<string> {
  return new Set(
    (process.env.CODESERVER_ADMINS ?? "")
      .split(",")
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean),
  );
}

// ── 로그인 실패 제한: 같은 IP · 사번이 1분에 5번 틀리면 막는다 ─────────────
const FAIL_LIMIT = 5;
const FAIL_WINDOW_MS = 60_000;
const globalFails = globalThis as unknown as { __csLoginFails?: Map<string, number[]> };
const fails: Map<string, number[]> = (globalFails.__csLoginFails ??= new Map<string, number[]>());

function recentFails(key: string): number[] {
  const now = Date.now();
  const list = (fails.get(key) ?? []).filter((t) => now - t < FAIL_WINDOW_MS);
  fails.set(key, list);
  return list;
}

export interface ClientInfo {
  ip: string | null;
  userAgent: string | null;
}

interface UserRow {
  emp_no: string;
  name: string;
  email: string | null;
  dept_code: string | null;
  status: "ACTIVE" | "DISABLED";
  role: UserRole;
}

function toSessionUser(r: UserRow, hash: string): SessionUser {
  return {
    empNo: r.emp_no,
    name: r.name,
    email: r.email,
    deptCode: r.dept_code,
    role: r.role,
    isAdmin: r.role === "ADMIN" || envAdmins().has(r.emp_no),
    special: isSpecialUser(r.emp_no),
    sessionRef: refOf(hash),
  };
}

const BAD_LOGIN = "이메일 또는 암호가 맞지 않습니다.";

/**
 * 사번 · 암호를 확인하고 세션을 만든다. 쿠키에 넣을 값(token)은 여기서만 보이고 DB 에는 해시만 남는다.
 */
/** 로그인은 이메일 + 통합 암호 (이메일이 없는 사용자는 로그인할 수 없다) */
export async function login(emailRaw: string, password: string, client: ClientInfo) {
  const email = emailRaw.trim().toLowerCase();
  const key = `${client.ip ?? ""}|${email}`;

  const [row] = await query<UserRow & { password_hash: string | null }>(
    "SELECT emp_no, name, email, dept_code, status, role, password_hash FROM users WHERE LOWER(email) = ?",
    [email],
  );
  // 없는 이메일이면 사번이 없으므로 시도한 이메일을 detail 에 남긴다
  const base = { empNo: row?.emp_no ?? null, ip: client.ip, userAgent: client.userAgent };
  const tried = row ? undefined : { email: email.slice(0, 200) };

  if (recentFails(key).length >= FAIL_LIMIT) {
    await recordSsoEvent({ ...base, event: "LOGIN", result: "FAIL", reason: "THROTTLED", detail: tried });
    throw new AppError("여러 번 틀렸습니다. 1분 뒤에 다시 시도하세요.", 429, "THROTTLED");
  }

  let reason: string | null = null;
  if (!row) reason = "UNKNOWN_USER";
  else if (row.status !== "ACTIVE") reason = "DISABLED_USER";
  else if (!row.password_hash || !(await bcrypt.compare(password, row.password_hash))) reason = "BAD_PASSWORD";

  if (reason || !row) {
    recentFails(key).push(Date.now());
    await recordSsoEvent({ ...base, event: "LOGIN", result: "FAIL", reason, detail: tried });
    // 어느 쪽이 틀렸는지(없는 이메일 · 중단 · 암호) 알려 주지 않는다
    throw new AppError(BAD_LOGIN, 401, "BAD_LOGIN");
  }
  fails.delete(key);

  const token = randomBytes(32).toString("base64url");
  const hash = sha256(token);
  const { idpSessionTtlMin } = await getAuthSettings();
  const maxAgeSec = idpSessionTtlMin * 60;
  await execute(
    `INSERT INTO auth_sessions (id_hash, emp_no, expires_at, last_seen_at, ip, user_agent)
     VALUES (?, ?, DATE_ADD(CURRENT_TIMESTAMP(3), INTERVAL ? SECOND), CURRENT_TIMESTAMP(3), ?, ?)`,
    [hash, row.emp_no, maxAgeSec, client.ip, client.userAgent?.slice(0, 255) ?? null],
  );
  const user = toSessionUser(row, hash);
  await recordSsoEvent({ ...base, event: "LOGIN", result: "OK", sessionRef: user.sessionRef, detail: { ttlMin: idpSessionTtlMin } });
  return { token, user, maxAgeSec };
}

/** 쿠키 값으로 세션 사용자를 찾는다. 만료 · 끊김 · 중단이면 null */
export async function getSessionUser(token: string | undefined | null): Promise<SessionUser | null> {
  if (!token || token.length > 100) return null;
  const hash = sha256(token);
  const [row] = await query<UserRow>(
    `SELECT u.emp_no, u.name, u.email, u.dept_code, u.status, u.role
     FROM auth_sessions s JOIN users u ON u.emp_no = s.emp_no
     WHERE s.id_hash = ? AND s.revoked_at IS NULL AND s.expires_at > CURRENT_TIMESTAMP(3) AND u.status = 'ACTIVE'`,
    [hash],
  );
  if (!row) return null;
  // 마지막 사용 시각은 5분에 한 번만 쓴다 (요청마다 쓰지 않게)
  await execute(
    `UPDATE auth_sessions SET last_seen_at = CURRENT_TIMESTAMP(3)
     WHERE id_hash = ? AND (last_seen_at IS NULL OR last_seen_at < DATE_SUB(CURRENT_TIMESTAMP(3), INTERVAL 5 MINUTE))`,
    [hash],
  );
  return toSessionUser(row, hash);
}

/** 이 세션을 끝낸다 */
export async function logout(token: string | undefined | null, client: ClientInfo): Promise<void> {
  if (!token) return;
  const hash = sha256(token);
  const [row] = await query<{ emp_no: string }>("SELECT emp_no FROM auth_sessions WHERE id_hash = ? AND revoked_at IS NULL", [hash]);
  if (!row) return;
  await execute("UPDATE auth_sessions SET revoked_at = CURRENT_TIMESTAMP(3) WHERE id_hash = ?", [hash]);
  await recordSsoEvent({ event: "LOGOUT", result: "OK", empNo: row.emp_no, sessionRef: refOf(hash), ip: client.ip, userAgent: client.userAgent });
}

/** 그 사용자의 코드서버 세션을 모두 끝낸다 (중단 · 암호 초기화). 끊은 수를 돌려준다 */
export async function revokeUserSessions(empNo: string, why: "DISABLED" | "PASSWORD_RESET", actor: string | null): Promise<number> {
  const res = await execute(
    "UPDATE auth_sessions SET revoked_at = CURRENT_TIMESTAMP(3) WHERE emp_no = ? AND revoked_at IS NULL AND expires_at > CURRENT_TIMESTAMP(3)",
    [empNo],
  );
  if (res.affectedRows > 0) {
    await recordSsoEvent({ event: "SESSION_REVOKE", result: "OK", empNo, detail: { count: res.affectedRows, why, actor } });
  }
  return res.affectedRows;
}

/** 요청에서 IP · 브라우저 정보를 읽는다 */
export function clientInfo(req: Request): ClientInfo {
  const fwd = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return { ip: fwd || req.headers.get("x-real-ip") || null, userAgent: req.headers.get("user-agent") };
}
