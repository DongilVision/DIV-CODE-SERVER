// MySQL 이 필요한 통합 테스트. DATABASE_URL 이 없으면 건너뛴다.
// 실행: npm run db:up && npm run db:migrate && npm test
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import fs from "node:fs";
import { createCustomer, updateCustomer } from "@/server/customers";
import { createProject } from "@/server/projects";
import { createDerivedCode } from "@/server/derived-codes";
import { listChangesSince, currentVersion } from "@/server/changes";
import { getPool } from "@/lib/db";
import { customerCreateSchema, derivedCreateSchema, projectCreateSchema } from "@/domain/schemas";

// 실제 API 와 같은 경로로 입력을 검증·정규화한다
const C = (v: unknown) => customerCreateSchema.parse(v);
const P = (v: unknown) => projectCreateSchema.parse(v);
const D = (v: unknown) => derivedCreateSchema.parse(v);

if (!process.env.DATABASE_URL && fs.existsSync(".env")) {
  const m = fs.readFileSync(".env", "utf8").match(/^DATABASE_URL=(.+)$/m);
  if (m) process.env.DATABASE_URL = m[1].trim();
}
const hasDb = !!process.env.DATABASE_URL;

describe.skipIf(!hasDb)("코드 발급 (MySQL)", () => {
  // 테스트는 2099년 일련번호를 써서 실제 데이터 연도와 겹치지 않게 한다
  const YEAR = 2099;

  beforeAll(async () => {
    const pool = getPool();
    await pool.query("DELETE d FROM derived_codes d JOIN projects p ON p.id = d.project_id WHERE p.code LIKE 'P99%'");
    await pool.query("DELETE FROM projects WHERE code LIKE 'P99%'");
    await pool.query("DELETE FROM code_sequences WHERE seq_key = 'PROJECT:99'");
  });

  afterAll(async () => {
    await getPool().end();
  });

  it("고객사 → 프로젝트 → 파생 코드를 형식대로 발급하고 변경 이력을 남긴다", async () => {
    const before = await currentVersion();
    const c = await createCustomer(C({ name: "테스트 고객사" }));
    expect(c.code).toMatch(/^C\d{5}$/);

    const p = await createProject(P({ customerCode: c.code, name: "테스트 프로젝트", year: YEAR }));
    expect(p.code).toBe("P99001");

    const d1 = await createDerivedCode(p.code, D({ name: "첫째" }));
    const d2 = await createDerivedCode(p.code, D({ name: "지정", suffix: "ZZ" }));
    const d3 = await createDerivedCode(p.code, D({ name: "둘째" }));
    expect([d1.code, d2.code, d3.code]).toEqual(["P99001-AA", "P99001-ZZ", "P99001-AB"]);
    await expect(createDerivedCode(p.code, D({ name: "중복", suffix: "ZZ" }))).rejects.toThrow("이미 발급된");

    // 다른 테스트 파일이 동시에 변경을 만들 수 있으므로 이 테스트가 만든 코드만 본다
    const mine = new Set([c.code, p.code, d1.code, d2.code, d3.code]);
    const events = (await listChangesSince(before)).filter((e) => mine.has(e.entityCode));
    expect(events.map((e) => `${e.entityType}:${e.entityCode}`)).toEqual([
      `CUSTOMER:${c.code}`,
      "PROJECT:P99001",
      "DERIVED_CODE:P99001-AA",
      "DERIVED_CODE:P99001-ZZ",
      "DERIVED_CODE:P99001-AB",
    ]);

    await updateCustomer(c.code, { status: "CLOSED" });
    await expect(createProject(P({ customerCode: c.code, name: "막힘", year: YEAR }))).rejects.toThrow("종료된 고객사");
    await updateCustomer(c.code, { status: "ACTIVE" });
  });

  it("동시에 20건을 발급해도 프로젝트 코드가 겹치지 않고 연속이다", async () => {
    const c = await createCustomer(C({ name: "동시성 고객사" }));
    const made = await Promise.all(
      Array.from({ length: 20 }, (_, i) => createProject(P({ customerCode: c.code, name: `동시 ${i}`, year: YEAR }))),
    );
    const seqs = made.map((p) => Number(p.code.slice(3))).sort((a, b) => a - b);
    expect(new Set(seqs).size).toBe(20);
    expect(seqs[19] - seqs[0]).toBe(19);
  });
});
