import "server-only";
import { query, execute } from "@/lib/db";
import { notFound } from "@/lib/errors";
import type { SystemReplica } from "@/domain/types";

interface Row {
  client_id: string;
  name: string;
  status: SystemReplica["status"];
  applied_version: number | null;
  reported_at: string | null;
}

/** 연동 시스템과 각 시스템이 마지막으로 적용한 데이터 버전 */
export async function listSystems(): Promise<SystemReplica[]> {
  const rows = await query<Row>(
    `SELECT s.client_id, s.name, s.status, r.applied_version, r.reported_at
     FROM systems s LEFT JOIN replica_status r ON r.system_id = s.id
     ORDER BY s.id`,
  );
  return rows.map((r) => ({
    clientId: r.client_id,
    name: r.name,
    status: r.status,
    appliedVersion: r.applied_version === null ? null : Number(r.applied_version),
    reportedAt: r.reported_at,
  }));
}

/** 자식 시스템이 적용한 버전을 보고한다 (버전은 뒤로 가지 않는다) */
export async function reportApplied(clientId: string, version: number): Promise<void> {
  const [sys] = await query<{ id: number }>("SELECT id FROM systems WHERE client_id = ?", [clientId]);
  if (!sys) throw notFound(`연동 시스템 ${clientId}`);
  await execute(
    `INSERT INTO replica_status (system_id, applied_version, reported_at) VALUES (?, ?, CURRENT_TIMESTAMP(3))
     ON DUPLICATE KEY UPDATE applied_version = GREATEST(applied_version, VALUES(applied_version)), reported_at = CURRENT_TIMESTAMP(3)`,
    [sys.id, version],
  );
}
