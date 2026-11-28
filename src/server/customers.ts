import "server-only";
import type { PoolConnection } from "mysql2/promise";
import { execute, query, withTransaction } from "@/lib/db";
import { notFound } from "@/lib/errors";
import { CodeRuleError, CUSTOMER_SEQ_MAX, formatCustomerCode } from "@/domain/codes";
import type { Customer } from "@/domain/types";
import type { CustomerCreateInput, CustomerUpdateInput } from "@/domain/schemas";
import { reserveNext } from "./sequences";
import { recordChange } from "./changes";

interface CustomerRow {
  id: number;
  code: string;
  name: string;
  biz_no: string | null;
  sales_owner: string | null;
  status: Customer["status"];
  memo: string | null;
  project_count: number;
  created_at: string;
  updated_at: string;
}

const SELECT = `
  SELECT c.*, (SELECT COUNT(*) FROM projects p WHERE p.customer_id = c.id) AS project_count
  FROM customers c`;

const toCustomer = (r: CustomerRow): Customer => ({
  code: r.code,
  name: r.name,
  bizNo: r.biz_no,
  salesOwner: r.sales_owner,
  status: r.status,
  memo: r.memo,
  projectCount: Number(r.project_count),
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

export async function listCustomers(): Promise<Customer[]> {
  const rows = await query<CustomerRow>(`${SELECT} ORDER BY c.code DESC`);
  return rows.map(toCustomer);
}

export async function getCustomer(code: string, conn?: PoolConnection): Promise<Customer> {
  const [row] = await query<CustomerRow>(`${SELECT} WHERE c.code = ?`, [code], conn);
  if (!row) throw notFound(`고객사 ${code}`);
  return toCustomer(row);
}

/** 고객사 코드(C + 5자리)를 발급하고 고객사를 등록한다 */
export async function createCustomer(input: CustomerCreateInput, actor: string | null = null): Promise<Customer> {
  return withTransaction(async (conn) => {
    const seq = await reserveNext(conn, "CUSTOMER", CUSTOMER_SEQ_MAX, () => new CodeRuleError("고객사 코드가 모두 소진되었습니다."));
    const code = formatCustomerCode(seq);
    await execute(
      "INSERT INTO customers (code, name, biz_no, sales_owner, memo) VALUES (?, ?, ?, ?, ?)",
      [code, input.name, input.bizNo ?? null, input.salesOwner ?? null, input.memo ?? null],
      conn,
    );
    const customer = await getCustomer(code, conn);
    await recordChange(conn, "CUSTOMER", code, "CREATE", snapshot(customer), actor);
    return customer;
  });
}

export async function updateCustomer(code: string, input: CustomerUpdateInput, actor: string | null = null): Promise<Customer> {
  return withTransaction(async (conn) => {
    const before = await getCustomer(code, conn);
    const fields: Record<string, unknown> = {
      name: input.name,
      biz_no: input.bizNo,
      sales_owner: input.salesOwner,
      memo: input.memo,
      status: input.status,
    };
    const sets = Object.entries(fields).filter(([, v]) => v !== undefined);
    if (sets.length === 0) return before;
    await execute(
      `UPDATE customers SET ${sets.map(([k]) => `${k} = ?`).join(", ")} WHERE code = ?`,
      [...sets.map(([, v]) => v), code],
      conn,
    );
    const after = await getCustomer(code, conn);
    const onlyStatus = sets.length === 1 && input.status !== undefined;
    await recordChange(conn, "CUSTOMER", code, onlyStatus ? "STATUS" : "UPDATE", snapshot(after), actor);
    return after;
  });
}

/** 복제용 페이로드: 화면 전용 집계값은 뺀다 */
function snapshot(c: Customer) {
  const { projectCount: _ignored, ...rest } = c;
  return rest;
}
