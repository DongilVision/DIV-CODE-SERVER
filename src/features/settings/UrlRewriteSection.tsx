"use client";

import { useMemo, useState } from "react";
import { ArrowRight, Globe, Pencil, Plus, Power, RotateCcw, Server, Shuffle, Trash2 } from "lucide-react";
import { Button } from "@/components/form/Button";
import { SegmentedControl } from "@/components/form/SegmentedControl";
import { DataTable, type Column } from "@/components/data/DataTable";
import { StatusBadge } from "@/components/data/StatusBadge";
import { useFeedback } from "@/components/feedback/FeedbackProvider";
import { useConfirm } from "@/components/overlay/ConfirmProvider";
import { api } from "@/lib/api-client";
import { useResource } from "@/lib/use-resource";
import { rewriteUrl, type RewriteDirection } from "@/domain/url-rewrite";
import type { UrlRewrite } from "@/domain/types";
import { UrlRewriteDialog } from "./UrlRewriteDialog";

/** 설정 › URL 대치: 규칙 목록, 추가·수정·중단·삭제, 변환 미리보기 */
export function UrlRewriteSection() {
  const { data, loading, reload } = useResource<UrlRewrite[]>("/api/url-rewrites");
  const [dialog, setDialog] = useState<{ open: boolean; rule: UrlRewrite | null }>({ open: false, rule: null });
  const [testUrl, setTestUrl] = useState("");
  const [direction, setDirection] = useState<RewriteDirection>("external");
  const { toast } = useFeedback();
  const confirm = useConfirm();

  const columns = useMemo<Column<UrlRewrite>[]>(
    () => [
      { key: "name", header: "이름", width: "200px", value: (r) => r.name, render: (r) => <b className="cell-strong">{r.name}</b> },
      {
        key: "internal",
        header: "내부 주소",
        value: (r) => r.internalBase,
        render: (r) => (
          <span className="url-cell">
            <Server size={13} />
            <span className="mono">{r.internalBase}</span>
          </span>
        ),
      },
      { key: "arrow", header: "", width: "36px", sortable: false, value: () => null, render: () => <ArrowRight size={14} className="subtle" /> },
      {
        key: "external",
        header: "외부 주소",
        value: (r) => r.externalBase,
        render: (r) => (
          <span className="url-cell">
            <Globe size={13} />
            <span className="mono">{r.externalBase}</span>
          </span>
        ),
      },
      {
        key: "enabled",
        header: "상태",
        width: "90px",
        value: (r) => (r.enabled ? "ACTIVE" : "CLOSED"),
        label: (v) => (v === "ACTIVE" ? "사용" : "중단"),
        render: (r) => <StatusBadge status={r.enabled ? "ACTIVE" : "CLOSED"} label={r.enabled ? "사용" : "중단"} />,
        filter: "select",
      },
    ],
    [],
  );

  const preview = testUrl.trim() ? rewriteUrl(testUrl.trim(), data ?? [], direction) : "";
  const changed = preview && preview !== testUrl.trim();

  async function toggle(r: UrlRewrite) {
    try {
      await api.patch(`/api/url-rewrites/${r.id}`, { enabled: !r.enabled });
      toast("success", `${r.name} ${r.enabled ? "중단" : "사용"}`);
      void reload();
    } catch (e) {
      toast("error", "바꾸지 못했습니다", e instanceof Error ? e.message : undefined);
    }
  }

  async function remove(r: UrlRewrite) {
    const ok = await confirm({
      title: `${r.name} 규칙을 삭제할까요?`,
      message: "연동 시스템에도 다음 배포 때 삭제가 반영됩니다. 잠시 멈추려면 삭제 대신 중단을 쓰세요.",
      confirmLabel: "삭제",
      tone: "danger",
    });
    if (!ok) return;
    try {
      await api.delete(`/api/url-rewrites/${r.id}`);
      toast("success", `${r.name} 삭제됨`);
      void reload();
    } catch (e) {
      toast("error", "삭제하지 못했습니다", e instanceof Error ? e.message : undefined);
    }
  }

  return (
    <section className="card settings-section">
      <header className="card__head">
        <h2>
          <Shuffle size={17} /> URL 대치
        </h2>
        <Button size="sm" variant="primary" icon={<Plus size={14} />} onClick={() => setDialog({ open: true, rule: null })}>
          규칙 추가
        </Button>
      </header>
      <p className="settings-section__desc muted">
        공유기(NAT) 뒤에 있어 사내 주소와 외부 주소가 다를 때 씁니다. 외부 주소로 접속한 사용자에게는 링크·리다이렉트 주소를 외부 주소로 바꿔 보여 주고,
        규칙은 연동 시스템에도 함께 배포됩니다.
      </p>

      <div className="settings-section__body">
        <DataTable
          rows={data ?? []}
          columns={columns}
          loading={loading && !data}
          rowKey={(r) => String(r.id)}
          initialSort={{ key: "name", dir: "asc" }}
          searchPlaceholder="이름, 주소 검색"
          onRowClick={(r) => setDialog({ open: true, rule: r })}
          rowMenuTitle={(r) => r.name}
          rowMenu={(r) => [
            { label: "수정", icon: <Pencil size={15} />, onSelect: () => setDialog({ open: true, rule: r }) },
            r.enabled
              ? { label: "중단", icon: <Power size={15} />, onSelect: () => toggle(r) }
              : { label: "다시 사용", icon: <RotateCcw size={15} />, onSelect: () => toggle(r) },
            "separator",
            { label: "삭제", icon: <Trash2 size={15} />, tone: "danger", onSelect: () => remove(r) },
          ]}
          empty={
            <div className="empty-state">
              <span className="empty-state__icon"><Shuffle size={22} /></span>
              <p>등록된 URL 대치 규칙이 없습니다.</p>
            </div>
          }
        />

        <div className="url-test">
          <div className="url-test__head">
            <b>변환 미리보기</b>
            <SegmentedControl
              ariaLabel="변환 방향"
              value={direction}
              onChange={setDirection}
              options={[
                { value: "external", label: "내부 → 외부" },
                { value: "internal", label: "외부 → 내부" },
              ]}
            />
          </div>
          <div className="input">
            <span className="input__adorn">{direction === "external" ? <Server size={15} /> : <Globe size={15} />}</span>
            <input
              value={testUrl}
              onChange={(e) => setTestUrl(e.target.value)}
              placeholder={direction === "external" ? "http://192.168.0.10:3000/projects/P26042" : "https://code.dongilvision.com:8443/login"}
              aria-label="변환할 주소"
              inputMode="url"
            />
          </div>
          {preview && (
            <div className={`url-test__result${changed ? " is-changed" : ""}`}>
              <ArrowRight size={15} />
              <span className="mono">{preview}</span>
              {!changed && <span className="subtle">맞는 규칙이 없어 그대로 사용</span>}
            </div>
          )}
        </div>
      </div>

      <UrlRewriteDialog
        open={dialog.open}
        rule={dialog.rule}
        onClose={() => setDialog({ open: false, rule: null })}
        onSaved={(r, created) => {
          setDialog({ open: false, rule: null });
          void reload();
          toast("success", `${r.name} ${created ? "추가됨" : "수정됨"}`);
        }}
      />
    </section>
  );
}
