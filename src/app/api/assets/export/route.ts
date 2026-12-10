import { handle } from "@/lib/http";
import { listAssets } from "@/server/assets";
import { assetsWorkbook } from "@/server/assets-export";

/** GET /api/assets/export — 재물 전체를 엑셀(.xlsx)로 내려받는다 */
export const GET = handle(async () => {
  const buf = await assetsWorkbook(await listAssets());
  const d = new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10).replaceAll("-", "");
  const name = `재물목록_${d}.xlsx`;
  return new Response(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="assets_${d}.xlsx"; filename*=UTF-8''${encodeURIComponent(name)}`,
      "Cache-Control": "no-store",
    },
  });
});
