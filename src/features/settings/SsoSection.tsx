"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Globe, KeyRound, Pencil, Save } from "lucide-react";
import { Button } from "@/components/form/Button";
import { TextField } from "@/components/form/Field";
import { DataTable, type Column } from "@/components/data/DataTable";
import { StatusBadge } from "@/components/data/StatusBadge";
import { useFeedback } from "@/components/feedback/FeedbackProvider";
import { api } from "@/lib/api-client";
import { useResource } from "@/lib/use-resource";
import type { AuthSettings, PublicUrlSetting, SystemSso } from "@/domain/types";
import { useApiAction } from "../useApiAction";
import { SystemSsoDialog } from "./SystemSsoDialog";

/** 분 → "14일", "12시간", "30분" */
export function minutesLabel(min: number): string {
  if (min % 1440 === 0) return `${min / 1440}일`;
  if (min % 60 === 0) return `${min / 60}시간`;
  return `${min}분`;
}

/** 설정 › 로그인 · SSO: 유효기간 기본값과 연동 시스템별 SSO 설정 (docs/심플SSO설계.txt 5-5 · 5-7) */
export function SsoSection() {
  const settings = useResource<AuthSettings>("/api/auth/settings");
  const systems = useResource<SystemSso[]>("/api/sso/systems");
  const [form, setForm] = useState({ ssoTokenTtlSec: "", idpSessionDays: "", systemSessionDays: "" });
  const [editing, setEditing] = useState<SystemSso | null>(null);
  const { run, pending, fieldErrors } = useApiAction();
  const publicUrl = useResource<PublicUrlSetting>("/api/server-settings/public-url");
  const [urlForm, setUrlForm] = useState("");
  const urlAction = useApiAction();
  const { toast } = useFeedback();

  useEffect(() => {
    const s = settings.data;
    if (s) {
      setForm({
        ssoTokenTtlSec: String(s.ssoTokenTtlSec),
        idpSessionDays: String(s.idpSessionTtlMin / 1440),
        systemSessionDays: String(s.systemSessionTtlMin / 1440),
      });
    }
  }, [settings.data]);

  useEffect(() => {
    if (publicUrl.data) setUrlForm(publicUrl.data.saved ?? "");
  }, [publicUrl.data]);

  async function saveUrl(e: FormEvent) {
    e.preventDefault();
    const saved = await urlAction.run(() => api.put<PublicUrlSetting>("/api/server-settings/public-url", { url: urlForm }));
    if (saved) {
      toast("success", "대표 URL 저장됨", saved.effective ? `SSO 토큰 발급자: ${saved.effective}` : "요청이 들어온 주소를 씁니다.");
      void publicUrl.reload();
    }
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    const days = (v: string) => Math.round(Number(v) * 1440);
    const saved = await run(() =>
      api.put<AuthSettings>("/api/auth/settings", {
        ssoTokenTtlSec: Number(form.ssoTokenTtlSec),
        idpSessionTtlMin: days(form.idpSessionDays),
        systemSessionTtlMin: days(form.systemSessionDays),
      }),
    );
    if (saved) {
      toast("success", "유효기간 저장됨", "새로 만드는 토큰 · 세션부터 적용됩니다.");
      void settings.reload();
    }
  }

  const defaults = settings.data;
  const columns = useMemo<Column<SystemSso>[]>(
    () => [
      { key: "name", header: "시스템", width: "160px", value: (r) => r.name, render: (r) => <b className="cell-strong">{r.name}</b> },
      { key: "clientId", header: "client_id", width: "130px", value: (r) => r.clientId, render: (r) => <span className="mono">{r.clientId}</span> },
      {
        key: "redirect",
        header: "돌아갈 주소",
        value: (r) => r.redirectUris.join(" "),
        render: (r) =>
          r.redirectUris.length ? (
            <span className="mono">{r.redirectUris.join(", ")}</span>
          ) : (
            <span className="subtle">등록 안 됨 — SSO 로그인 불가</span>
          ),
      },
      {
        key: "token",
        header: "토큰",
        width: "110px",
        value: (r) => r.ssoTokenTtlSec,
        render: (r) => (r.ssoTokenTtlSec === null ? <span className="subtle">기본 ({defaults?.ssoTokenTtlSec ?? "-"}초)</span> : `${r.ssoTokenTtlSec}초`),
      },
      {
        key: "session",
        header: "세션",
        width: "110px",
        value: (r) => r.sessionTtlMin,
        render: (r) =>
          r.sessionTtlMin === null ? (
            <span className="subtle">기본 ({defaults ? minutesLabel(defaults.systemSessionTtlMin) : "-"})</span>
          ) : (
            minutesLabel(r.sessionTtlMin)
          ),
      },
      {
        key: "dbUser",
        header: "공유 DB 계정",
        width: "200px",
        value: (r) => r.dbUser,
        render: (r) =>
          r.dbUser && (
            <span className="mono" title={r.dbReady ? "연동 시스템이 CODESERVER_URL 만으로 접속 정보를 받아 갑니다" : "암호가 등록되지 않았습니다 (scripts/sso-grant.mjs)"}>
              {r.dbUser}@{r.dbHost ?? "?"} {r.dbReady ? "" : "(암호 없음)"}
            </span>
          ),
      },
      {
        key: "status",
        header: "상태",
        width: "80px",
        value: (r) => r.status,
        render: (r) => <StatusBadge status={r.status === "ACTIVE" ? "ACTIVE" : "CLOSED"} label={r.status === "ACTIVE" ? "사용" : "중단"} />,
      },
    ],
    [defaults],
  );

  return (
    <section className="card settings-section">
      <header className="card__head">
        <h2>로그인 · SSO</h2>
        <span className="muted">코드서버에 한 번 로그인하면 연동 시스템에 암호 없이 들어갑니다. 바꾼 유효기간은 새로 만드는 토큰 · 세션부터 적용됩니다.</span>
      </header>

      <form className="form-grid" onSubmit={saveUrl}>
        <TextField
          label="대표 URL"
          className="span-2"
          value={urlForm}
          onChange={(e) => setUrlForm(e.target.value)}
          error={urlAction.fieldErrors.url}
          placeholder={publicUrl.data?.env ?? "http://div.iptime.org:9000"}
          hint={
            "SSO 토큰의 발급자(iss). 연동 시스템의 CODESERVER_URL 과 같아야 한다. " +
            (publicUrl.data?.saved
              ? ""
              : publicUrl.data?.env
                ? `비우면 환경 변수 값 (${publicUrl.data.env})`
                : "비우면 요청이 들어온 주소")
          }
          leading={<Globe size={15} />}
        />
        <div className="span-2" style={{ display: "flex", justifyContent: "flex-end" }}>
          <Button variant="primary" type="submit" icon={<Save size={16} />} loading={urlAction.pending}>
            대표 URL 저장
          </Button>
        </div>
      </form>

      <form className="form-grid" onSubmit={save}>
        <TextField
          label="SSO 토큰 (초)"
          type="number"
          min={10}
          max={300}
          value={form.ssoTokenTtlSec}
          onChange={(e) => setForm((f) => ({ ...f, ssoTokenTtlSec: e.target.value }))}
          error={fieldErrors.ssoTokenTtlSec}
          hint="주소창으로 건너가는 1회용 토큰. 10초 ~ 5분, 기본 60초"
          leading={<KeyRound size={15} />}
        />
        <TextField
          label="코드서버 세션 (일)"
          type="number"
          min={0.01}
          max={30}
          step="any"
          value={form.idpSessionDays}
          onChange={(e) => setForm((f) => ({ ...f, idpSessionDays: e.target.value }))}
          error={fieldErrors.idpSessionTtlMin}
          hint="이 기간 동안 암호를 다시 묻지 않는다. 최대 30일, 기본 14일"
        />
        <TextField
          label="시스템 세션 기본 (일)"
          type="number"
          min={0.01}
          max={30}
          step="any"
          value={form.systemSessionDays}
          onChange={(e) => setForm((f) => ({ ...f, systemSessionDays: e.target.value }))}
          error={fieldErrors.systemSessionTtlMin}
          hint="연동 시스템 로그인 유지 기간 (시스템별로 바꿀 수 있다)"
        />
        <div className="span-2" style={{ display: "flex", justifyContent: "flex-end" }}>
          <Button variant="primary" type="submit" icon={<Save size={16} />} loading={pending}>
            유효기간 저장
          </Button>
        </div>
      </form>

      <h3 className="settings-subtitle">연동 시스템</h3>
      <DataTable
        rows={systems.data ?? []}
        columns={columns}
        loading={systems.loading && !systems.data}
        rowKey={(r) => r.clientId}
        searchPlaceholder="시스템 · 주소 검색"
        onRowClick={(r) => setEditing(r)}
        rowMenuTitle={(r) => r.name}
        rowMenu={(r) => [{ label: "SSO 설정 수정", icon: <Pencil size={15} />, onSelect: () => setEditing(r) }]}
      />

      <SystemSsoDialog
        system={editing}
        defaults={defaults ?? null}
        onClose={() => setEditing(null)}
        onSaved={(s) => {
          setEditing(null);
          toast("success", `${s.name} SSO 설정 저장됨`);
          void systems.reload();
        }}
      />
    </section>
  );
}
