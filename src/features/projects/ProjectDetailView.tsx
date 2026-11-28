"use client";

import { useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { Building2, CalendarRange, Copy, Pencil, Plus, Power, RotateCcw, Tags, UserRound } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/form/Button";
import { DataTable } from "@/components/data/DataTable";
import { CodeChip } from "@/components/data/CodeChip";
import { StatusBadge } from "@/components/data/StatusBadge";
import { useFeedback } from "@/components/feedback/FeedbackProvider";
import { useConfirm } from "@/components/overlay/ConfirmProvider";
import { api } from "@/lib/api-client";
import { copyText } from "@/lib/clipboard";
import { formatDateTime, formatPeriod } from "@/lib/format";
import { useResource } from "@/lib/use-resource";
import { SUFFIX_COUNT } from "@/domain/codes";
import { PROJECT_STATUS_LABEL, type Customer, type DerivedCode, type Project } from "@/domain/types";
import { ProjectDialog } from "./ProjectDialog";
import { DerivedDialog } from "./DerivedDialog";
import { derivedColumns } from "./derived-columns";
import { ErrorState } from "../shared/ErrorState";

export function ProjectDetailView({ code }: { code: string }) {
  const project = useResource<Project>(`/api/projects/${code}`);
  const derived = useResource<DerivedCode[]>(`/api/projects/${code}/derived`);
  const customers = useResource<Customer[]>("/api/customers");
  const [editOpen, setEditOpen] = useState(false);
  const [derivedDialog, setDerivedDialog] = useState<{ open: boolean; item: DerivedCode | null }>({ open: false, item: null });
  const { toast, snackbar } = useFeedback();
  const confirm = useConfirm();
  const columns = useMemo(() => derivedColumns(false), []);

  if (project.error) {
    return (
      <div className="page">
        <PageHeader title={code} breadcrumbs={[{ href: "/projects", label: "프로젝트" }]} />
        <ErrorState message={project.error.message} onRetry={project.reload} />
      </div>
    );
  }

  const p = project.data;
  const used = derived.data?.length ?? 0;
  const closed = p?.status === "CLOSED";

  async function setDerivedStatus(d: DerivedCode, status: DerivedCode["status"]) {
    if (status === "CLOSED") {
      const ok = await confirm({
        title: `${d.code} 를 종료할까요?`,
        message: "종료한 코드는 다른 용도로 다시 발급되지 않습니다. 필요하면 다시 사용으로 바꿀 수 있습니다.",
        confirmLabel: "종료",
        tone: "danger",
      });
      if (!ok) return;
    }
    try {
      await api.patch(`/api/derived-codes/${d.code}`, { status });
      toast("success", `${d.code} ${status === "CLOSED" ? "종료" : "사용"} 처리됨`);
      void derived.reload();
    } catch (e) {
      toast("error", "상태를 바꾸지 못했습니다", e instanceof Error ? e.message : undefined);
    }
  }

  return (
    <div className="page">
      <PageHeader
        breadcrumbs={[{ href: "/projects", label: "프로젝트" }]}
        title={
          <span className="title-with-code">
            {p ? <CodeChip code={p.code} size="lg" /> : <span className="skeleton skeleton--title" />}
            <span>{p?.name}</span>
          </span>
        }
        actions={
          p && (
            <>
              <Button icon={<Pencil size={15} />} onClick={() => setEditOpen(true)}>
                수정
              </Button>
              <Button variant="primary" icon={<Plus size={16} />} disabled={closed} title={closed ? "종료된 프로젝트입니다" : undefined} onClick={() => setDerivedDialog({ open: true, item: null })}>
                파생 코드 발급
              </Button>
            </>
          )
        }
      />

      {p && (
        <section className="info-grid">
          <InfoItem icon={<Building2 size={16} />} label="고객사">
            <Link href={`/projects?customer=${p.customerCode}`} className="cell-link">
              <span className="mono subtle">{p.customerCode}</span> {p.customerName}
            </Link>
          </InfoItem>
          <InfoItem icon={<Power size={16} />} label="상태">
            <StatusBadge status={p.status} label={PROJECT_STATUS_LABEL[p.status]} />
          </InfoItem>
          <InfoItem icon={<UserRound size={16} />} label="PM">
            {p.pmEmpNo ?? <span className="subtle">미지정</span>}
          </InfoItem>
          <InfoItem icon={<CalendarRange size={16} />} label="기간">
            {formatPeriod(p.startDate, p.endDate) || <span className="subtle">미정</span>}
          </InfoItem>
          <InfoItem icon={<Tags size={16} />} label="파생 코드 사용량">
            <span className="usage">
              <span className="usage__bar">
                <i style={{ width: `${Math.max(2, (used / SUFFIX_COUNT) * 100)}%` }} />
              </span>
              <span className="num">
                {used} / {SUFFIX_COUNT}
              </span>
            </span>
          </InfoItem>
          <InfoItem icon={<CalendarRange size={16} />} label="최근 수정">
            <span className="muted">{formatDateTime(p.updatedAt)}</span>
          </InfoItem>
          {p.memo && (
            <div className="info-grid__memo">
              <span className="info-item__label">메모</span>
              <p>{p.memo}</p>
            </div>
          )}
        </section>
      )}

      <div className="section-head">
        <h2>파생 코드</h2>
        <p className="muted">
          <span className="mono">{code}-TT</span> · 대문자 알파벳 2자리(AA~ZZ)
        </p>
      </div>

      {derived.error ? (
        <ErrorState message={derived.error.message} onRetry={derived.reload} />
      ) : (
        <DataTable
          rows={derived.data ?? []}
          columns={columns}
          loading={derived.loading && !derived.data}
          rowKey={(r) => r.code}
          initialSort={{ key: "code", dir: "asc" }}
          searchPlaceholder="코드, 이름 검색"
          onRowClick={(r) => setDerivedDialog({ open: true, item: r })}
          rowMenuTitle={(r) => r.code}
          rowMenu={(r) => [
            { label: "코드 복사", icon: <Copy size={15} />, onSelect: async () => ((await copyText(r.code)) ? toast("success", `${r.code} 복사됨`) : toast("error", "복사하지 못했습니다")) },
            { label: "수정", icon: <Pencil size={15} />, onSelect: () => setDerivedDialog({ open: true, item: r }) },
            "separator",
            r.status === "ACTIVE"
              ? { label: "종료", icon: <Power size={15} />, tone: "danger", onSelect: () => setDerivedStatus(r, "CLOSED") }
              : { label: "다시 사용", icon: <RotateCcw size={15} />, onSelect: () => setDerivedStatus(r, "ACTIVE") },
          ]}
          empty={
            <div className="empty-state">
              <span className="empty-state__icon"><Tags size={22} /></span>
              <p>발급된 파생 코드가 없습니다.</p>
              {!closed && (
                <Button variant="primary" size="sm" icon={<Plus size={14} />} onClick={() => setDerivedDialog({ open: true, item: null })}>
                  {code}-AA 발급
                </Button>
              )}
            </div>
          }
        />
      )}

      {p && (
        <ProjectDialog
          open={editOpen}
          project={p}
          customers={customers.data ?? []}
          onClose={() => setEditOpen(false)}
          onSaved={(saved) => {
            setEditOpen(false);
            project.setData(saved);
            toast("success", `${saved.code} 수정됨`);
          }}
        />
      )}
      <DerivedDialog
        open={derivedDialog.open}
        projectCode={code}
        derived={derivedDialog.item}
        onClose={() => setDerivedDialog({ open: false, item: null })}
        onSaved={(d, created) => {
          setDerivedDialog({ open: false, item: null });
          void derived.reload();
          if (created)
            snackbar(
              <>
                파생 코드 <b className="mono">{d.code}</b> 발급됨
              </>,
              { label: "복사", onClick: () => void copyText(d.code).then((ok) => ok && toast("success", `${d.code} 복사됨`)) },
            );
          else toast("success", `${d.code} 수정됨`);
        }}
      />
    </div>
  );
}

function InfoItem({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <div className="info-item">
      <span className="info-item__label">
        {icon}
        {label}
      </span>
      <div className="info-item__value">{children}</div>
    </div>
  );
}
