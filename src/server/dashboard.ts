import "server-only";
import { query } from "@/lib/db";
import type { DashboardSummary } from "@/domain/types";
import { currentVersion, listRecentChanges } from "./changes";
import { listSystems } from "./systems";

export async function getDashboardSummary(): Promise<DashboardSummary> {
  const [c] = await query<{ total: number; active: number }>(
    "SELECT COUNT(*) AS total, COALESCE(SUM(status = 'ACTIVE'), 0) AS active FROM customers",
  );
  const [p] = await query<{ total: number; active: number; planned: number }>(
    `SELECT COUNT(*) AS total, COALESCE(SUM(status = 'ACTIVE'), 0) AS active,
            COALESCE(SUM(status = 'PLANNED'), 0) AS planned FROM projects`,
  );
  const [d] = await query<{ total: number }>("SELECT COUNT(*) AS total FROM derived_codes");
  return {
    dataVersion: await currentVersion(),
    customers: { total: Number(c.total), active: Number(c.active) },
    projects: { total: Number(p.total), active: Number(p.active), planned: Number(p.planned) },
    derivedCodes: Number(d.total),
    recentChanges: await listRecentChanges(8),
    systems: await listSystems(),
  };
}
