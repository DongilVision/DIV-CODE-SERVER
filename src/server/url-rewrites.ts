import "server-only";
import type { PoolConnection } from "mysql2/promise";
import { execute, query, withTransaction } from "@/lib/db";
import { conflict, notFound } from "@/lib/errors";
import type { UrlRewrite } from "@/domain/types";
import type { UrlRewriteCreateInput, UrlRewriteUpdateInput } from "@/domain/schemas";
import { rewriteUrl, type RewriteDirection } from "@/domain/url-rewrite";
import { recordChange } from "./changes";

interface Row {
  id: number;
  name: string;
  internal_base: string;
  external_base: string;
  enabled: number;
  created_at: string;
  updated_at: string;
}

const toRule = (r: Row): UrlRewrite => ({
  id: Number(r.id),
  name: r.name,
  internalBase: r.internal_base,
  externalBase: r.external_base,
  enabled: !!r.enabled,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

const key = (r: UrlRewrite) => `URL#${r.id}`;

export async function listUrlRewrites(): Promise<UrlRewrite[]> {
  return (await query<Row>("SELECT * FROM url_rewrites ORDER BY id")).map(toRule);
}

async function getRule(id: number, conn?: PoolConnection): Promise<UrlRewrite> {
  const [row] = await query<Row>("SELECT * FROM url_rewrites WHERE id = ?", [id], conn);
  if (!row) throw notFound("URL 대치 규칙");
  return toRule(row);
}

const dup = (err: unknown) =>
  (err as { code?: string }).code === "ER_DUP_ENTRY" ? conflict("같은 내부 주소의 규칙이 이미 있습니다.", "internalBase") : err;

export async function createUrlRewrite(input: UrlRewriteCreateInput, actor: string | null = null): Promise<UrlRewrite> {
  try {
    return await withTransaction(async (conn) => {
      const res = await execute(
        "INSERT INTO url_rewrites (name, internal_base, external_base, enabled) VALUES (?, ?, ?, ?)",
        [input.name, input.internalBase, input.externalBase, input.enabled === false ? 0 : 1],
        conn,
      );
      const rule = await getRule(Number(res.insertId), conn);
      await recordChange(conn, "URL_REWRITE", key(rule), "CREATE", rule, actor);
      return rule;
    });
  } catch (err) {
    throw dup(err);
  }
}

export async function updateUrlRewrite(id: number, input: UrlRewriteUpdateInput, actor: string | null = null): Promise<UrlRewrite> {
  try {
    return await withTransaction(async (conn) => {
      const before = await getRule(id, conn);
      const fields: Record<string, unknown> = {
        name: input.name,
        internal_base: input.internalBase,
        external_base: input.externalBase,
        enabled: input.enabled === undefined ? undefined : input.enabled ? 1 : 0,
      };
      const sets = Object.entries(fields).filter(([, v]) => v !== undefined);
      if (sets.length === 0) return before;
      await execute(`UPDATE url_rewrites SET ${sets.map(([k]) => `${k} = ?`).join(", ")} WHERE id = ?`, [...sets.map(([, v]) => v), id], conn);
      const after = await getRule(id, conn);
      await recordChange(conn, "URL_REWRITE", key(after), sets.length === 1 && input.enabled !== undefined ? "STATUS" : "UPDATE", after, actor);
      return after;
    });
  } catch (err) {
    throw dup(err);
  }
}

/** 규칙은 코드가 아니므로 삭제할 수 있다. 자식 시스템에는 DELETE 이벤트로 전달된다 */
export async function deleteUrlRewrite(id: number, actor: string | null = null): Promise<void> {
  await withTransaction(async (conn) => {
    const rule = await getRule(id, conn);
    await execute("DELETE FROM url_rewrites WHERE id = ?", [id], conn);
    await recordChange(conn, "URL_REWRITE", key(rule), "DELETE", { id: rule.id }, actor);
  });
}

export async function resolveUrl(url: string, direction: RewriteDirection): Promise<string> {
  return rewriteUrl(url, await listUrlRewrites(), direction);
}
