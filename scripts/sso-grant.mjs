// 연동 시스템 하나의 공유 DB 계정을 만드는 SQL 을 찍는다 (docs/심플SSO설계.txt 5-8).
// root 로 실행해야 하므로 SQL 을 화면에 내고, 사람이 확인한 뒤 root 로 넣는다.
// 암호는 systems.db_password 에 그대로 넣는다 (보호는 계정의 접속 IP 제한).
// 그래서 연동 시스템은 CODESERVER_URL 만 알면 GET /api/sso/connect 로 접속 정보를 받는다 (코드서버 저장소 폴더에서 실행할 것).
//
//   node scripts/sso-grant.mjs --client sys-builder --user sys_builder --host 192.168.2.54 > grant.sql
//   docker compose exec -T mysql mysql -uroot -p codeserver < grant.sql
//
// 계정이 하는 일: 공유 뷰 읽기(shared_users · shared_customers · shared_projects · shared_sso_keys),
// 그리고 자기 시스템 기록 뷰(sso_events_<user>) 에 SYSTEM_* 기록 쓰기. 표 권한은 없다 → 암호 해시를 볼 수 없다.
import { randomBytes } from "node:crypto";

const args = Object.fromEntries(
  process.argv
    .slice(2)
    .join(" ")
    .split(/\s*--/)
    .filter(Boolean)
    .map((kv) => {
      const [k, ...v] = kv.trim().split(/\s+/);
      return [k, v.join(" ")];
    }),
);

const client = args.client;
const user = args.user;
const host = args.host;
const db = args.db || "codeserver";
const password = args.password || randomBytes(18).toString("base64url");

const fail = (msg) => {
  console.error(msg);
  console.error("사용: node scripts/sso-grant.mjs --client sys-builder --user sys_builder --host 192.168.2.54 [--db codeserver] [--password …]");
  process.exit(1);
};
if (!/^[a-z0-9-]{2,40}$/.test(client ?? "")) fail("--client 는 systems.client_id (예: sys-builder)");
if (!/^[a-z][a-z0-9_]{1,31}$/.test(user ?? "")) fail("--user 는 영문 소문자로 시작하는 소문자 · 숫자 · _ (예: sys_builder)");
if (!/^[0-9A-Za-z.%_-]{1,60}$/.test(host ?? "")) fail("--host 는 그 시스템 서버 IP (예: 192.168.2.54, 시험용 %)");
if (!/^[A-Za-z0-9_]{1,64}$/.test(db)) fail("--db 이름이 이상합니다");
if (/['\\]/.test(password)) fail("--password 에 ' 나 \\ 를 쓰지 마세요");

const account = `'${user}'@'${host}'`;
const logView = `sso_events_${user}`;
const sql = `-- ${client} 공유 DB 계정 (${new Date().toISOString()})
-- 암호: ${password}
--   ↑ 연동 시스템은 CODESERVER_URL 만 있으면 코드서버에서 받아 간다 (따로 적어 둘 필요 없음). 이 파일은 넣은 뒤 지운다.
CREATE USER IF NOT EXISTS ${account} IDENTIFIED BY '${password}';
ALTER USER ${account} IDENTIFIED BY '${password}';

-- 자기 시스템 기록만 쓰는 뷰: client_id · event 가 다르면 CHECK OPTION 이 거절한다
CREATE OR REPLACE SQL SECURITY DEFINER VIEW \`${db}\`.\`${logView}\` AS
  SELECT occurred_at, event, result, reason, client_id, emp_no, jti, session_ref, ip, user_agent, detail
  FROM \`${db}\`.sso_events
  WHERE client_id = '${client}' AND event IN ('SYSTEM_LOGIN', 'SYSTEM_LOGOUT', 'SYSTEM_REVOKE')
  WITH CHECK OPTION;

GRANT SELECT ON \`${db}\`.shared_users     TO ${account};
GRANT SELECT ON \`${db}\`.shared_customers TO ${account};
GRANT SELECT ON \`${db}\`.shared_projects  TO ${account};
GRANT SELECT ON \`${db}\`.shared_sso_keys  TO ${account};
GRANT INSERT ON \`${db}\`.\`${logView}\` TO ${account};

-- 연동 시스템이 GET /api/sso/connect 로 받아 갈 접속 정보
UPDATE \`${db}\`.systems SET db_user = '${user}', db_host = '${host}', db_password = '${password}' WHERE client_id = '${client}';
`;
process.stdout.write(sql);
