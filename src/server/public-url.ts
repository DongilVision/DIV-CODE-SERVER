import "server-only";
import { execute, query } from "@/lib/db";
import { normalizePublicUrl } from "@/domain/public-url";
import { recordSsoEvent } from "@/server/auth/events";
import type { PublicUrlSetting } from "@/domain/types";

const KEY = "public_url";

export async function getPublicUrl(): Promise<PublicUrlSetting> {
  const [row] = await query<{ value: string }>("SELECT value FROM server_settings WHERE `key` = ?", [KEY]);
  const saved = row ? normalizePublicUrl(row.value) : null;
  const env = normalizePublicUrl(process.env.CODESERVER_PUBLIC_URL ?? "");
  return { saved, env, effective: saved ?? env };
}

/** 대표 URL 저장. null 이면 지워서 환경 변수 · 요청 주소로 돌아간다. SSO 기록에 SETTING_CHANGE 를 남긴다 */
export async function setPublicUrl(url: string | null, actor: string | null): Promise<PublicUrlSetting> {
  const before = await getPublicUrl();
  if (url === before.saved) return before;
  if (url) {
    await execute(
      "INSERT INTO server_settings (`key`, value, updated_by) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE value = VALUES(value), updated_by = VALUES(updated_by)",
      [KEY, url, actor],
    );
  } else {
    await execute("DELETE FROM server_settings WHERE `key` = ?", [KEY]);
  }
  await recordSsoEvent({ event: "SETTING_CHANGE", result: "OK", empNo: actor, detail: { key: KEY, from: before.saved, to: url } });
  return getPublicUrl();
}

/** 토큰의 iss = 대표 URL. 없으면 요청이 들어온 주소 */
export async function issuer(requestOrigin: string): Promise<string> {
  return ((await getPublicUrl()).effective ?? requestOrigin).replace(/\/+$/, "");
}
