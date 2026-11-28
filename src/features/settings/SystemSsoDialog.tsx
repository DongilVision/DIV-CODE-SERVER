"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Link2 } from "lucide-react";
import { Dialog } from "@/components/overlay/Dialog";
import { Button } from "@/components/form/Button";
import { TextAreaField, TextField } from "@/components/form/Field";
import { api } from "@/lib/api-client";
import type { AuthSettings, SystemSso } from "@/domain/types";
import { useApiAction } from "../useApiAction";
import { minutesLabel } from "./SsoSection";

interface Props {
  system: SystemSso | null;
  defaults: AuthSettings | null;
  onClose: () => void;
  onSaved: (s: SystemSso) => void;
}

/** 연동 시스템 하나의 SSO 설정: 돌아갈 주소 · 유효기간 · 공유 DB 계정 */
export function SystemSsoDialog({ system, defaults, onClose, onSaved }: Props) {
  const [form, setForm] = useState({ redirectUris: "", ssoTokenTtlSec: "", sessionDays: "", dbUser: "" });
  const { run, pending, fieldErrors } = useApiAction();

  useEffect(() => {
    if (system) {
      setForm({
        redirectUris: system.redirectUris.join("\n"),
        ssoTokenTtlSec: system.ssoTokenTtlSec === null ? "" : String(system.ssoTokenTtlSec),
        sessionDays: system.sessionTtlMin === null ? "" : String(system.sessionTtlMin / 1440),
        dbUser: system.dbUser ?? "",
      });
    }
  }, [system]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!system) return;
    const saved = await run(() =>
      api.patch<SystemSso>(`/api/sso/systems/${system.clientId}`, {
        redirectUris: form.redirectUris
          .split(/\s+/)
          .map((s) => s.trim())
          .filter(Boolean),
        ssoTokenTtlSec: form.ssoTokenTtlSec.trim() ? Number(form.ssoTokenTtlSec) : null,
        sessionTtlMin: form.sessionDays.trim() ? Math.round(Number(form.sessionDays) * 1440) : null,
        dbUser: form.dbUser.trim() || null,
      }),
    );
    if (saved) onSaved(saved);
  }

  return (
    <Dialog
      open={!!system}
      onClose={onClose}
      icon={<Link2 size={20} />}
      title={system ? `${system.name} SSO 설정` : "SSO 설정"}
      description="돌아갈 주소는 글자 그대로 같아야 토큰을 보냅니다. 유효기간을 비우면 기본값을 씁니다."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            취소
          </Button>
          <Button variant="primary" type="submit" form="system-sso-form" loading={pending}>
            저장
          </Button>
        </>
      }
    >
      <form id="system-sso-form" className="form-grid" onSubmit={submit}>
        <TextAreaField
          label="돌아갈 주소 (redirect_uri)"
          value={form.redirectUris}
          onChange={(e) => setForm((f) => ({ ...f, redirectUris: e.target.value }))}
          error={fieldErrors.redirectUris}
          placeholder={"http://192.168.2.54:8080/sso/callback"}
          hint="한 줄에 하나. 접속 주소가 여럿이면(IP · 이름) 모두 넣습니다."
          rows={3}
          className="span-2 mono"
        />
        <TextField
          label="SSO 토큰 (초)"
          type="number"
          min={10}
          max={300}
          value={form.ssoTokenTtlSec}
          onChange={(e) => setForm((f) => ({ ...f, ssoTokenTtlSec: e.target.value }))}
          error={fieldErrors.ssoTokenTtlSec}
          placeholder={defaults ? `기본 ${defaults.ssoTokenTtlSec}` : ""}
        />
        <TextField
          label="시스템 세션 (일)"
          type="number"
          min={0.01}
          max={30}
          step="any"
          value={form.sessionDays}
          onChange={(e) => setForm((f) => ({ ...f, sessionDays: e.target.value }))}
          error={fieldErrors.sessionTtlMin}
          placeholder={defaults ? `기본 ${minutesLabel(defaults.systemSessionTtlMin)}` : ""}
        />
        <TextField
          label="공유 DB 계정"
          value={form.dbUser}
          onChange={(e) => setForm((f) => ({ ...f, dbUser: e.target.value }))}
          error={fieldErrors.dbUser}
          placeholder="sys_builder"
          hint="scripts/sso-grant.mjs 로 만든 계정 이름"
          className="span-2 mono"
        />
      </form>
    </Dialog>
  );
}
