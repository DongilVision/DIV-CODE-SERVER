// 사용자 등록과 GitHub 팀 자동 등록 (MySQL 필요, GitHub API 는 가짜 fetch 로 대체)
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import bcrypt from "bcryptjs";
import { TEST_DB } from "./test-db";
import { getPool } from "@/lib/db";
import { departmentCreateSchema, userCreateSchema, userUpdateSchema } from "@/domain/schemas";
import { createDepartment } from "@/server/departments";
import { DEFAULT_PASSWORD, createUser, resetPassword, updateUser } from "@/server/users";
import { requireSyncToken } from "@/server/sync-auth";


interface Call {
  method: string;
  path: string;
}

describe.skipIf(!TEST_DB)("사용자 · GitHub 팀 자동 등록", () => {
  const calls: Call[] = [];

  beforeAll(async () => {
    const pool = getPool();
    await pool.query("DELETE FROM users WHERE emp_no LIKE 'T9%'");
    await pool.query("DELETE FROM departments WHERE code LIKE 'TD%'");
    await createDepartment(departmentCreateSchema.parse({ code: "TD1", name: "테스트1팀", gitTeamSlug: "team-one" }));
    await createDepartment(departmentCreateSchema.parse({ code: "TD2", name: "테스트2팀", gitTeamSlug: "team-two" }));
    await createDepartment(departmentCreateSchema.parse({ code: "TD3", name: "팀 없음" }));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    calls.length = 0;
  });

  afterAll(async () => {
    await getPool().end();
  });

  function fakeGithub(state: "active" | "pending" = "active") {
    vi.stubEnv("CODESERVER_GITHUB_TOKEN", "test-token");
    vi.stubEnv("CODESERVER_GITHUB_ORG", "DongilVision");
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init: RequestInit) => {
        calls.push({ method: String(init.method), path: new URL(url).pathname });
        return init.method === "PUT"
          ? new Response(JSON.stringify({ state }), { status: 200 })
          : new Response(null, { status: 204 });
      }),
    );
  }

  it("이메일·전화번호·Slack ID·Git ID 를 저장하고 조직 팀에 등록한다", async () => {
    fakeGithub();
    const u = await createUser(
      userCreateSchema.parse({
        empNo: "t9001",
        name: "김테스트",
        email: "Kim@DongilVision.com",
        phone: "010-1234-5678",
        slackId: "u04abcdef",
        gitId: "kim-test",
        deptCode: "TD1",
      }),
    );
    expect(u).toMatchObject({
      empNo: "T9001",
      email: "kim@dongilvision.com",
      phone: "010-1234-5678",
      slackId: "U04ABCDEF",
      gitId: "kim-test",
      deptName: "테스트1팀",
      gitTeamStatus: "ACTIVE",
      gitTeamSlug: "team-one",
    });
    expect(calls).toEqual([{ method: "PUT", path: "/orgs/DongilVision/teams/team-one/memberships/kim-test" }]);
  });

  it("조직을 옮기면 이전 팀에서 빼고 새 팀에 넣는다", async () => {
    fakeGithub("pending");
    const u = await updateUser("T9001", userUpdateSchema.parse({ deptCode: "TD2" }));
    expect(calls).toEqual([
      { method: "DELETE", path: "/orgs/DongilVision/teams/team-one/memberships/kim-test" },
      { method: "PUT", path: "/orgs/DongilVision/teams/team-two/memberships/kim-test" },
    ]);
    expect(u).toMatchObject({ gitTeamStatus: "PENDING", gitTeamSlug: "team-two" });
  });

  it("중단하면 팀에서 제외하고, 다시 재직하면 다시 넣는다", async () => {
    fakeGithub();
    const off = await updateUser("T9001", userUpdateSchema.parse({ status: "DISABLED" }));
    expect(off).toMatchObject({ status: "DISABLED", gitTeamStatus: "REMOVED", gitTeamSlug: null });
    const on = await updateUser("T9001", userUpdateSchema.parse({ status: "ACTIVE" }));
    expect(on).toMatchObject({ gitTeamStatus: "ACTIVE", gitTeamSlug: "team-two" });
    expect(calls.map((c) => c.method)).toEqual(["DELETE", "PUT"]);
  });

  it("팀이 없는 조직이거나 토큰이 없으면 호출하지 않고 이유를 남긴다", async () => {
    fakeGithub();
    const noTeam = await createUser(userCreateSchema.parse({ empNo: "T9002", name: "팀없음", gitId: "no-team", deptCode: "TD3" }));
    expect(noTeam.gitTeamStatus).toBe("SKIPPED");
    expect(calls).toEqual([]);

    vi.unstubAllEnvs();
    vi.stubEnv("CODESERVER_GITHUB_TOKEN", "");
    const noToken = await createUser(userCreateSchema.parse({ empNo: "T9003", name: "토큰없음", gitId: "no-token", deptCode: "TD1" }));
    expect(noToken.gitTeamStatus).toBe("SKIPPED");
    expect(calls).toEqual([]);
  });

  it("Slack ID·Git ID 중복과 없는 조직은 알아보기 쉬운 오류로 막는다", async () => {
    await expect(createUser(userCreateSchema.parse({ empNo: "T9004", name: "중복", slackId: "U04ABCDEF" }))).rejects.toThrow("Slack ID");
    await expect(createUser(userCreateSchema.parse({ empNo: "T9005", name: "중복", gitId: "kim-test" }))).rejects.toThrow("Git ID");
    await expect(createUser(userCreateSchema.parse({ empNo: "T9006", name: "조직없음", deptCode: "NOPE" }))).rejects.toThrow("조직 코드");
  });

  it("등록하면 초기 암호 1234 가 들어가고, 초기화하면 다시 1234 로 돌아간다", async () => {
    vi.stubEnv("CODESERVER_GITHUB_TOKEN", "");
    const hashOf = async () => {
      const [rows] = await getPool().query("SELECT password_hash FROM users WHERE emp_no = 'T9010'");
      return (rows as { password_hash: string | null }[])[0].password_hash;
    };
    await createUser(userCreateSchema.parse({ empNo: "T9010", name: "암호" }));
    const first = await hashOf();
    expect(first && bcrypt.compareSync(DEFAULT_PASSWORD, first)).toBe(true);

    await getPool().query("UPDATE users SET password_hash = 'changed' WHERE emp_no = 'T9010'");
    await resetPassword("T9010");
    const reset = await hashOf();
    expect(reset && bcrypt.compareSync("1234", reset)).toBe(true);

    await expect(resetPassword("T9999")).rejects.toThrow("T9999");
  });

  it("CODESERVER_SYNC_TOKEN 을 설정하면 복제 API 는 같은 Bearer 토큰만 받는다", () => {
    const req = (auth?: string) => new Request("http://x/api/sync/snapshot", { headers: auth ? { authorization: auth } : {} });
    vi.stubEnv("CODESERVER_SYNC_TOKEN", "");
    expect(() => requireSyncToken(req())).not.toThrow();
    vi.stubEnv("CODESERVER_SYNC_TOKEN", "s3cret");
    expect(() => requireSyncToken(req())).toThrow("토큰");
    expect(() => requireSyncToken(req("Bearer nope"))).toThrow("토큰");
    expect(() => requireSyncToken(req("Bearer s3cret"))).not.toThrow();
  });

  it("형식이 틀린 입력은 검증에서 막는다", () => {
    expect(() => userCreateSchema.parse({ empNo: "T9", name: "x", slackId: "abc" })).toThrow("Slack ID");
    expect(() => userCreateSchema.parse({ empNo: "T9", name: "x", phone: "전화" })).toThrow("전화번호");
    expect(() => userCreateSchema.parse({ empNo: "T9", name: "x", email: "nope" })).toThrow("이메일");
    expect(() => userCreateSchema.parse({ empNo: "T9", name: "x", gitId: "-bad-" })).toThrow("GitHub");
  });
});
