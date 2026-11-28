import { ok, handle } from "@/lib/http";
import { listDerivedCodes } from "@/server/derived-codes";

export const GET = handle(async () => ok(await listDerivedCodes()));
