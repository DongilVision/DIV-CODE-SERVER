import "server-only";
import { execute, query } from "@/lib/db";
import { AppError, notFound } from "@/lib/errors";
import type { Asset } from "@/domain/types";
import type { AssetCreateInput, AssetUpdateInput } from "@/domain/schemas";

interface AssetRow {
  id: number;
  asset_no: string;
  name: string;
  purpose: string | null;
  manager_emp_no: string | null;
  manager_name: string | null;
  serial: string | null;
  spec: string | null;
  created_at: string;
  updated_at: string;
}

const SELECT = `
  SELECT a.*, u.name AS manager_name
  FROM assets a LEFT JOIN users u ON u.emp_no = a.manager_emp_no`;

const toAsset = (r: AssetRow): Asset => ({
  id: Number(r.id),
  assetNo: r.asset_no,
  name: r.name,
  purpose: r.purpose,
  managerEmpNo: r.manager_emp_no,
  managerName: r.manager_name,
  serial: r.serial,
  spec: r.spec,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

export async function listAssets(): Promise<Asset[]> {
  return (await query<AssetRow>(`${SELECT} ORDER BY a.asset_no`)).map(toAsset);
}

export async function getAsset(id: number): Promise<Asset> {
  const [row] = await query<AssetRow>(`${SELECT} WHERE a.id = ?`, [id]);
  if (!row) throw notFound("재물");
  return toAsset(row);
}

async function checkManager(empNo: string | null | undefined) {
  if (!empNo) return;
  const [u] = await query<{ emp_no: string }>("SELECT emp_no FROM users WHERE emp_no = ?", [empNo]);
  if (!u) throw new AppError(`사번 ${empNo} 인 사용자가 없습니다.`, 422, "VALIDATION", "managerEmpNo");
}

/** 관리번호가 겹치면 409 (그 칸에 표시) */
function duplicate(e: unknown, assetNo: string | undefined): never {
  if ((e as { code?: string }).code === "ER_DUP_ENTRY") {
    throw new AppError(`관리번호 ${assetNo} 는 이미 있습니다.`, 409, "DUPLICATE", "assetNo");
  }
  throw e;
}

export async function createAsset(input: AssetCreateInput): Promise<Asset> {
  await checkManager(input.managerEmpNo);
  try {
    const r = await execute(
      "INSERT INTO assets (asset_no, name, purpose, manager_emp_no, serial, spec) VALUES (?, ?, ?, ?, ?, ?)",
      [input.assetNo, input.name, input.purpose ?? null, input.managerEmpNo ?? null, input.serial ?? null, input.spec ?? null],
    );
    return await getAsset(Number(r.insertId));
  } catch (e) {
    duplicate(e, input.assetNo);
  }
}

export async function updateAsset(id: number, input: AssetUpdateInput): Promise<Asset> {
  const before = await getAsset(id);
  await checkManager(input.managerEmpNo);
  const fields: Record<string, unknown> = {
    asset_no: input.assetNo,
    name: input.name,
    purpose: input.purpose,
    manager_emp_no: input.managerEmpNo,
    serial: input.serial,
    spec: input.spec,
  };
  const sets = Object.entries(fields).filter(([, v]) => v !== undefined);
  if (sets.length === 0) return before;
  try {
    await execute(`UPDATE assets SET ${sets.map(([k]) => `${k} = ?`).join(", ")} WHERE id = ?`, [...sets.map(([, v]) => v), id]);
  } catch (e) {
    duplicate(e, input.assetNo);
  }
  return getAsset(id);
}

export async function deleteAsset(id: number): Promise<void> {
  const r = await execute("DELETE FROM assets WHERE id = ?", [id]);
  if (!r.affectedRows) throw notFound("재물");
}
