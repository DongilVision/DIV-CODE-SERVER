// 재물관리: 관리번호 대문자 · 중복 거절 · 관리자 연결 · 사용자 삭제 시 관리자 비움 · 지우기 (MySQL 필요)
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { TEST_DB } from "./test-db";
import { getPool } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { assetCreateSchema, assetUpdateSchema, userCreateSchema } from "@/domain/schemas";
import { createUser } from "@/server/users";
import { createAsset, deleteAsset, getAsset, listAssets, updateAsset } from "@/server/assets";

describe.skipIf(!TEST_DB)("재물관리", () => {
  beforeAll(async () => {
    const pool = getPool();
    await pool.query("DELETE FROM assets WHERE asset_no LIKE 'TDV%'");
    await pool.query("DELETE FROM users WHERE emp_no = 'T6001'");
    await createUser(userCreateSchema.parse({ empNo: "T6001", name: "홍길동" }));
  });

  afterAll(async () => {
    await getPool().query("DELETE FROM assets WHERE asset_no LIKE 'TDV%'");
    await getPool().query("DELETE FROM users WHERE emp_no = 'T6001'");
    await getPool().end();
  });

  it("등록 · 관리자 이름 · 여러 줄 규격", async () => {
    const a = await createAsset(assetCreateSchema.parse({ assetNo: "tdv66", name: "PC", purpose: "사무용", managerEmpNo: "T6001", serial: "00:1A:2B:3C:4D:5E", spec: "CPU i7\n메모리 32GB" }));
    expect(a.assetNo).toBe("TDV66");
    expect(a.managerName).toBe("홍길동");
    expect(a.purpose).toBe("사무용");
    expect(a.spec).toBe("CPU i7\n메모리 32GB");
    expect((await listAssets()).some((x) => x.id === a.id)).toBe(true);
  });

  it("관리번호가 겹치면 409, 없는 관리자는 422", async () => {
    await expect(createAsset(assetCreateSchema.parse({ assetNo: "TDV66", name: "모니터" }))).rejects.toMatchObject({ status: 409, field: "assetNo" });
    await expect(createAsset(assetCreateSchema.parse({ assetNo: "TDV67", name: "모니터", managerEmpNo: "X0000" }))).rejects.toMatchObject({ status: 422, field: "managerEmpNo" });
  });

  it("수정 · 빈 값은 지움 · 사용자를 지우면 관리자가 비고 · 지우기", async () => {
    const b = await createAsset(assetCreateSchema.parse({ assetNo: "TDV68", name: "노트북", managerEmpNo: "T6001", serial: "SN1" }));
    const u = await updateAsset(b.id, assetUpdateSchema.parse({ name: "노트북 15", serial: "", purpose: "개발용" }));
    expect(u.name).toBe("노트북 15");
    expect(u.serial).toBeNull();
    expect(u.purpose).toBe("개발용");
    expect(u.managerEmpNo).toBe("T6001");
    await getPool().query("DELETE FROM users WHERE emp_no = 'T6001'");
    expect((await getAsset(b.id)).managerEmpNo).toBeNull();
    await deleteAsset(b.id);
    await expect(getAsset(b.id)).rejects.toBeInstanceOf(AppError);
  });

  it("관리번호 형식", () => {
    expect(assetCreateSchema.safeParse({ assetNo: "DV 66", name: "PC" }).success).toBe(false);
    expect(assetCreateSchema.safeParse({ assetNo: "", name: "PC" }).success).toBe(false);
  });
});
