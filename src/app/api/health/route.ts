import { ok, handle } from "@/lib/http";
import { query } from "@/lib/db";

export const GET = handle(async () => {
  await query("SELECT 1");
  return ok({ status: "ok" });
});
