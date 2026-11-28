import { ok, handle } from "@/lib/http";
import { getDashboardSummary } from "@/server/dashboard";

export const GET = handle(async () => ok(await getDashboardSummary()));
