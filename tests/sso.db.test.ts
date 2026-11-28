// 심플 SSO: 로그인 · 세션 · 토큰 발급 · 유효기간 (MySQL 필요, docs/심플SSO설계.txt)
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createPublicKey, verify } from "node:crypto";
import { TEST_DB } from "./test-db";
import { getPool } from "@/lib/db";
import { authSettingsSchema, systemUpdateSchema, userCreateSchema } from "@/domain/schemas";
import { createUser, resetPassword, updateUser } from "@/server/users";
import { getSessionUser, login, logout } from "@/server/auth/session";
import { getAuthSettings, updateAuthSettings } from "@/server/auth/settings";
import { authorize } from "@/server/sso/authorize";
import { updateSystem } from "@/server/systems";
import { systemConnectInfo } from "@/server/sso/connect";
import { getPublicUrl, setPublicUrl } from "@/server/public-url";


const client = { ip: "10.9.9.9", userAgent: "vitest" };
const CB = "http://builder.test:8080/sso/callback";

function decode(token: string) {
  const [h, p, s] = token.split(".");
  return { header: JSON.parse(Buffer.from(h, "base64url").toString()), claims: JSON.parse(Buffer.from(p, "base64url").toString()), input: `${h}.${p}`, sig: Buffer.from(s, "base64url") };
}

describe.skipIf(!TEST_DB)("심플 SSO", () => {
  beforeAll(async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "cs-sso-"));
    process.env.SSO_PRIVATE_KEY_FILE = path.join(tmp, "ed25519.pem");
    vi.stubEnv("CODESERVER_GITHUB_TOKEN", "");
    const pool = getPool();
    await pool.query("DELETE FROM auth_sessions WHERE emp_no LIKE 'T8%'");
    await pool.query("DELETE FROM sso_events WHERE emp_no LIKE 'T8%' OR client_id = 'sys-test'");
    await pool.query("DELETE FROM users WHERE emp_no LIKE 'T8%'");
    await pool.query("DELETE FROM systems WHERE client_id = 'sys-test'");
    await pool.query("INSERT INTO systems (client_id, name, redirect_uris) VALUES ('sys-test', '시험 시스템', JSON_ARRAY(?))", [CB]);
    await createUser(userCreateSchema.parse({ empNo: "T8001", name: "로그인", email: "t8001@test.local" }));
    await createUser(userCreateSchema.parse({ empNo: "T8002", name: "중단될사람", email: "t8002@test.local" }));
  });

  afterAll(async () => {
    const pool = getPool();
    await pool.query("DELETE FROM sso_events WHERE emp_no LIKE 'T8%' OR client_id = 'sys-test'");
    await pool.query("DELETE FROM auth_sessions WHERE emp_no LIKE 'T8%'");
    await pool.query("DELETE FROM systems WHERE client_id = 'sys-test'");
    await pool.end();
    vi.unstubAllEnvs();
  });

  it("이메일 · 암호(초기 1234)로 로그인하면 세션이 생기고, 로그아웃하면 끝난다", async () => {
    await expect(login("t8001@test.local", "틀림", client)).rejects.toThrow("이메일 또는 암호");
    await expect(login("t8999@test.local", "1234", client)).rejects.toThrow("이메일 또는 암호");
    const { token, user, maxAgeSec } = await login("T8001@Test.Local", "1234", client);
    expect(user.empNo).toBe("T8001");
    expect(user.isAdmin).toBe(false);
    expect(maxAgeSec).toBe((await getAuthSettings()).idpSessionTtlMin * 60);
    expect((await getSessionUser(token))?.name).toBe("로그인");

    const [rows] = await getPool().query("SELECT id_hash FROM auth_sessions WHERE emp_no = 'T8001'");
    expect(JSON.stringify(rows)).not.toContain(token); // 쿠키 값은 DB 에 남지 않는다

    await logout(token, client);
    expect(await getSessionUser(token)).toBeNull();
    const [ev] = await getPool().query("SELECT event, result, reason FROM sso_events WHERE emp_no = 'T8001' ORDER BY id");
    expect((ev as { event: string; result: string; reason: string | null }[]).map((e) => `${e.event}:${e.result}:${e.reason ?? ""}`)).toEqual([
      "LOGIN:FAIL:BAD_PASSWORD",
      "LOGIN:OK:",
      "LOGOUT:OK:",
    ]);
  });

  it("같은 IP · 이메일이 5번 틀리면 1분 막는다", async () => {
    const c = { ip: "10.8.8.8", userAgent: "vitest" };
    for (let i = 0; i < 5; i++) await expect(login("t8002@test.local", "x", c)).rejects.toThrow("이메일 또는 암호");
    await expect(login("t8002@test.local", "1234", c)).rejects.toThrow("1분 뒤");
    expect((await login("t8002@test.local", "1234", { ...c, ip: "10.8.8.9" })).user.empNo).toBe("T8002");
  });

  it("중단하거나 암호를 초기화하면 코드서버 세션이 끝난다", async () => {
    const a = await login("t8002@test.local", "1234", client);
    await resetPassword("T8002");
    expect(await getSessionUser(a.token)).toBeNull();

    const b = await login("t8002@test.local", "1234", client);
    await updateUser("T8002", { status: "DISABLED" });
    expect(await getSessionUser(b.token)).toBeNull();
    await expect(login("t8002@test.local", "1234", client)).rejects.toThrow("이메일 또는 암호");
  });

  it("CODESERVER_ADMINS 에 있거나 role=ADMIN 이면 관리자", async () => {
    vi.stubEnv("CODESERVER_ADMINS", "e1, T8001");
    const { token } = await login("t8001@test.local", "1234", client);
    expect((await getSessionUser(token))?.isAdmin).toBe(true);
    vi.stubEnv("CODESERVER_ADMINS", "");
    expect((await getSessionUser(token))?.isAdmin).toBe(false);
    await updateUser("T8001", { role: "ADMIN" });
    expect((await getSessionUser(token))?.isAdmin).toBe(true);
    await updateUser("T8001", { role: "USER" });
  });

  it("/sso/authorize: 시스템 · 돌아갈 주소 · state 를 확인하고, 로그인돼 있으면 서명 토큰을 붙여 보낸다", async () => {
    const { token: sess } = await login("t8001@test.local", "1234", client);
    const user = (await getSessionUser(sess))!;
    const origin = "http://code.test:3000";

    expect(await authorize({ clientId: "sys-none", redirectUri: CB, state: "s" }, user, client, origin)).toMatchObject({ kind: "error" });
    expect(await authorize({ clientId: "sys-test", redirectUri: CB + "x", state: "s" }, user, client, origin)).toMatchObject({ kind: "error" });
    expect(await authorize({ clientId: "sys-test", redirectUri: "http://evil.test/sso/callback", state: "s" }, user, client, origin)).toMatchObject({ kind: "error" });
    expect(await authorize({ clientId: "sys-test", redirectUri: CB, state: "" }, user, client, origin)).toMatchObject({ kind: "error" });
    expect(await authorize({ clientId: "sys-test", redirectUri: CB, state: "s" }, null, client, origin)).toEqual({ kind: "login" });

    const r = await authorize({ clientId: "sys-test", redirectUri: CB, state: "st-1" }, user, client, origin);
    expect(r.kind).toBe("redirect");
    const loc = new URL((r as { location: string }).location);
    expect(loc.origin + loc.pathname).toBe(CB);
    expect(loc.searchParams.get("state")).toBe("st-1");

    const t = decode(loc.searchParams.get("token")!);
    expect(t.header).toMatchObject({ alg: "EdDSA", typ: "JWT" });
    // 자식 시스템처럼: 공유 뷰의 공개키로 서명 확인
    const [keys] = await getPool().query("SELECT public_key_b64url AS x FROM shared_sso_keys WHERE kid = ?", [t.header.kid]);
    const x = (keys as { x: string }[])[0].x;
    const pub = createPublicKey({ key: { kty: "OKP", crv: "Ed25519", x }, format: "jwk" });
    expect(verify(null, Buffer.from(t.input), pub, t.sig)).toBe(true);
    expect(verify(null, Buffer.from(t.input + "x"), pub, t.sig)).toBe(false);

    const s = await getAuthSettings();
    expect(t.claims).toMatchObject({ iss: origin, aud: "sys-test", sub: "T8001", name: "로그인", email: "t8001@test.local", sid: user.sessionRef });
    expect(t.claims.exp - t.claims.iat).toBe(s.ssoTokenTtlSec);
    expect(t.claims.sst).toBe(s.systemSessionTtlMin * 60);
    expect(t.claims.jti).toMatch(/^[0-9a-f]{32}$/);

    // 대표 URL 을 저장하면 그것이 iss, 지우면 요청 주소로 돌아간다
    await setPublicUrl("http://div.test:9000", "T8001");
    const rIss = await authorize({ clientId: "sys-test", redirectUri: CB, state: "st-2" }, user, client, origin);
    expect(decode(new URL((rIss as { location: string }).location).searchParams.get("token")!).claims.iss).toBe("http://div.test:9000");
    await setPublicUrl(null, "T8001");
    expect((await getPublicUrl()).saved).toBeNull();

    // 시스템별 유효기간이 기본값보다 앞선다
    await updateSystem("sys-test", systemUpdateSchema.parse({ ssoTokenTtlSec: 30, sessionTtlMin: 600 }), "T8001");
    const r2 = await authorize({ clientId: "sys-test", redirectUri: CB, state: "st-2" }, user, client, origin);
    const t2 = decode(new URL((r2 as { location: string }).location).searchParams.get("token")!);
    expect(t2.claims.exp - t2.claims.iat).toBe(30);
    expect(t2.claims.sst).toBe(36000);

    const [ev] = await getPool().query("SELECT result, reason FROM sso_events WHERE client_id IN ('sys-test','sys-none') AND event = 'TOKEN_ISSUE' ORDER BY id");
    expect((ev as { result: string; reason: string | null }[]).map((e) => e.reason ?? e.result)).toEqual([
      "UNKNOWN_CLIENT",
      "BAD_REDIRECT",
      "BAD_REDIRECT",
      "BAD_STATE",
      "OK",
      "OK",
      "OK",
    ]);
  });

  it("/api/sso/connect: 암호가 등록되고 IP 로 묶인 계정이면 공유 DB 주소를 준다", async () => {
    await expect(systemConnectInfo("sys-test")).rejects.toThrow("공유 DB 계정이 아직 없습니다");
    await getPool().query("UPDATE systems SET db_user = 'sys_test', db_host = '%', db_password = ? WHERE client_id = 'sys-test'", ["p@ss:/word"]);
    await expect(systemConnectInfo("sys-test")).rejects.toThrow("'%'");
    await getPool().query("UPDATE systems SET db_host = '10.1.2.3' WHERE client_id = 'sys-test'");
    const info = await systemConnectInfo("sys-test");
    const u = new URL(info.dbUrl);
    expect(decodeURIComponent(u.username)).toBe("sys_test");
    expect(decodeURIComponent(u.password)).toBe("p@ss:/word");
    expect(u.host).toBe(new URL(process.env.DATABASE_URL!).host);
    expect(info.boundHost).toBe("10.1.2.3");
    await getPool().query("UPDATE systems SET status = 'DISABLED' WHERE client_id = 'sys-test'");
    await expect(systemConnectInfo("sys-test")).rejects.toThrow("중단된");
    await getPool().query("UPDATE systems SET status = 'ACTIVE' WHERE client_id = 'sys-test'");
  });

  it("유효기간: 범위 밖은 거절하고, 바꾸면 SETTING_CHANGE 를 남긴다", async () => {
    expect(() => authSettingsSchema.parse({ ssoTokenTtlSec: 301 })).toThrow("300 이하");
    expect(() => authSettingsSchema.parse({ idpSessionTtlMin: 5 })).toThrow("10 이상");
    const before = await getAuthSettings();
    await updateAuthSettings({ ssoTokenTtlSec: before.ssoTokenTtlSec === 60 ? 61 : 60 }, "T8001");
    const [ev] = await getPool().query("SELECT detail FROM sso_events WHERE event = 'SETTING_CHANGE' AND emp_no = 'T8001' AND client_id IS NULL ORDER BY id DESC LIMIT 1");
    expect(JSON.stringify(ev)).toContain("sso_token_ttl_sec");
    await updateAuthSettings({ ssoTokenTtlSec: before.ssoTokenTtlSec }, "T8001");
  });
});
