// 메모카드: 본인 것만 · 새 메모는 맨 앞 · 끌어서 바꾼 순서 저장 · 프로젝트 연결 (MySQL 필요)
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { TEST_DB } from "./test-db";
import { getPool } from "@/lib/db";
import { customerCreateSchema, memoCreateSchema, projectCreateSchema, userCreateSchema } from "@/domain/schemas";
import { createCustomer } from "@/server/customers";
import { createProject } from "@/server/projects";
import { createUser } from "@/server/users";
import { createMemo, deleteMemo, listMemos, reorderMemos, updateMemo } from "@/server/memos";

describe.skipIf(!TEST_DB)("메모카드", () => {
  let projectCode = "";

  beforeAll(async () => {
    const pool = getPool();
    await pool.query("DELETE FROM users WHERE emp_no IN ('T7001', 'T7002')"); // 메모는 CASCADE 로 함께 지워진다
    await createUser(userCreateSchema.parse({ empNo: "T7001", name: "메모주인" }));
    await createUser(userCreateSchema.parse({ empNo: "T7002", name: "다른사람" }));
    const c = await createCustomer(customerCreateSchema.parse({ name: "메모 시험 고객" }));
    projectCode = (await createProject(projectCreateSchema.parse({ customerCode: c.code, name: "메모 시험 프로젝트", year: 2097 }))).code;
  });

  afterAll(async () => {
    await getPool().query("DELETE FROM users WHERE emp_no IN ('T7001', 'T7002')");
    await getPool().end();
  });

  it("새 메모는 맨 앞, 순서를 바꾸면 저장된다", async () => {
    const a = await createMemo("T7001", memoCreateSchema.parse({ title: "A" }));
    const b = await createMemo("T7001", memoCreateSchema.parse({ title: "B", priority: "S" }));
    const c = await createMemo("T7001", memoCreateSchema.parse({ title: "C", starred: true }));
    expect((await listMemos("T7001")).map((m) => m.title)).toEqual(["C", "B", "A"]);

    // 일부만 보내도 빠진 것은 뒤에 붙는다
    const after = await reorderMemos("T7001", [a.id, c.id]);
    expect(after.map((m) => m.title)).toEqual(["A", "C", "B"]);
    expect(after.find((m) => m.id === c.id)?.starred).toBe(true);
    expect(after.find((m) => m.id === b.id)?.priority).toBe("S");
  });

  it("남의 메모는 보이지도, 고쳐지지도, 옮겨지지도 않는다", async () => {
    const mine = await listMemos("T7001");
    expect(await listMemos("T7002")).toEqual([]);
    await expect(updateMemo("T7002", mine[0].id, { title: "가로채기" })).rejects.toThrow("찾을 수 없습니다");
    await expect(deleteMemo("T7002", mine[0].id)).rejects.toThrow("찾을 수 없습니다");
    await reorderMemos("T7002", mine.map((m) => m.id).reverse());
    expect((await listMemos("T7001")).map((m) => m.id)).toEqual(mine.map((m) => m.id));
    await expect(listMemos(null)).rejects.toThrow("로그인");
  });

  it("프로젝트를 고르면 코드 · 이름이 함께 오고, 없는 프로젝트는 거절", async () => {
    const [m] = await listMemos("T7001");
    const linked = await updateMemo("T7001", m.id, { projectCode, starred: true, priority: "A" });
    expect(linked).toMatchObject({ projectCode, projectName: "메모 시험 프로젝트", starred: true, priority: "A" });
    await expect(updateMemo("T7001", m.id, { projectCode: "P99999" })).rejects.toThrow("없습니다");
    expect((await updateMemo("T7001", m.id, { projectCode: null })).projectCode).toBeNull();
    expect((await updateMemo("T7001", m.id, { progress: 80 })).progress).toBe(80);
  });

  it("지우면 목록에서 빠진다", async () => {
    const [m] = await listMemos("T7001");
    await deleteMemo("T7001", m.id);
    expect((await listMemos("T7001")).some((x) => x.id === m.id)).toBe(false);
  });
});
