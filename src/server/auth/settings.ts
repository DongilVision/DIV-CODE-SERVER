import "server-only";
import { execute, query } from "@/lib/db";
import type { AuthSettings } from "@/domain/types";
import type { AuthSettingsInput } from "@/domain/schemas";
import { recordSsoEvent } from "./events";

const KEYS: Record<keyof AuthSettings, string> = {
  ssoTokenTtlSec: "sso_token_ttl_sec",
  idpSessionTtlMin: "idp_session_ttl_min",
  systemSessionTtlMin: "system_session_ttl_min",
};

export const DEFAULT_AUTH_SETTINGS: AuthSettings = { ssoTokenTtlSec: 60, idpSessionTtlMin: 20160, systemSessionTtlMin: 20160 };

/** 유효기간 기본값 (docs/심플SSO설계.txt 5-7) */
export async function getAuthSettings(): Promise<AuthSettings> {
  const rows = await query<{ key: string; value: number }>("SELECT `key`, value FROM auth_settings");
  const byKey = new Map(rows.map((r) => [r.key, Number(r.value)]));
  const out = { ...DEFAULT_AUTH_SETTINGS };
  for (const [field, key] of Object.entries(KEYS) as [keyof AuthSettings, string][]) {
    const v = byKey.get(key);
    if (v !== undefined) out[field] = v;
  }
  return out;
}

/** 기본값을 바꾼다. 바뀐 항목마다 SSO 기록에 SETTING_CHANGE 를 남긴다 */
export async function updateAuthSettings(input: AuthSettingsInput, actor: string | null): Promise<AuthSettings> {
  const before = await getAuthSettings();
  for (const [field, key] of Object.entries(KEYS) as [keyof AuthSettings, string][]) {
    const v = input[field];
    if (v === undefined || v === before[field]) continue;
    await execute(
      "INSERT INTO auth_settings (`key`, value, updated_by) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE value = VALUES(value), updated_by = VALUES(updated_by)",
      [key, v, actor],
    );
    await recordSsoEvent({ event: "SETTING_CHANGE", result: "OK", empNo: actor, detail: { key, from: before[field], to: v } });
  }
  return getAuthSettings();
}
