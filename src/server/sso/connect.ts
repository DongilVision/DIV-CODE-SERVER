import "server-only";
import { query } from "@/lib/db";
import { AppError, notFound } from "@/lib/errors";
import { open } from "@/server/crypto/secret-box";

/** 연동 시스템에게 줄 공유 DB 주소의 호스트:포트. SHARED_DB_PUBLIC_HOST 가 없으면 코드서버 DATABASE_URL 의 것 */
function sharedDbEndpoint(): { host: string; port: number; database: string } {
  const u = new URL(process.env.DATABASE_URL ?? "");
  const pub = process.env.SHARED_DB_PUBLIC_HOST?.trim();
  const [host, port] = pub ? pub.split(":") : [u.hostname, u.port];
  return { host, port: Number(port || 3306), database: u.pathname.replace(/^\//, "") };
}

/**
 * GET /api/sso/connect 의 답 (docs/심플SSO설계.txt 6장). 연동 시스템이 CODESERVER_URL 만으로 공유 DB 에 붙게 한다.
 * 보호는 MySQL 계정에 있다: 계정이 그 시스템 서버 IP 에 묶여 있어 다른 곳에서는 이 암호로 로그인되지 않는다.
 * 그래서 '%'(어디서나) 계정의 암호는 내주지 않는다.
 */
export async function systemConnectInfo(clientId: string) {
  const [s] = await query<{ client_id: string; status: string; db_user: string | null; db_host: string | null; db_password_enc: string | null }>(
    "SELECT client_id, status, db_user, db_host, db_password_enc FROM systems WHERE client_id = ?",
    [clientId],
  );
  if (!s) throw notFound(`연동 시스템 ${clientId}`);
  if (s.status !== "ACTIVE") throw new AppError("중단된 연동 시스템입니다.", 403, "FORBIDDEN");
  if (!s.db_user || !s.db_host || !s.db_password_enc) {
    throw new AppError("이 시스템의 공유 DB 계정이 아직 없습니다. 코드서버에서 scripts/sso-grant.mjs 로 만드세요.", 409, "NOT_READY");
  }
  if (s.db_host.includes("%")) throw new AppError("어디서나 접속되는 계정('%')의 암호는 내주지 않습니다. 서버 IP 로 묶어 다시 만드세요.", 409, "NOT_READY");
  const ep = sharedDbEndpoint();
  const password = open(s.db_password_enc);
  const dbUrl = `mysql://${encodeURIComponent(s.db_user)}:${encodeURIComponent(password)}@${ep.host}:${ep.port}/${ep.database}`;
  return { clientId: s.client_id, dbUrl, dbUser: s.db_user, boundHost: s.db_host };
}
