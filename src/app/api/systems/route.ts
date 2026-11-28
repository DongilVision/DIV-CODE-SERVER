import { ok, handle } from "@/lib/http";
import { listSystems } from "@/server/systems";

export const GET = handle(async () => ok(await listSystems()));
