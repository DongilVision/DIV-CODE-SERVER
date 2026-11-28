"use client";

import { useMemo, useState } from "react";
import { Network, Pencil, Plus } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/form/Button";
import { DataTable, type Column } from "@/components/data/DataTable";
import { StatusBadge } from "@/components/data/StatusBadge";
import { GithubIcon } from "@/components/data/GithubIcon";
import { useFeedback } from "@/components/feedback/FeedbackProvider";
import { useResource } from "@/lib/use-resource";
import type { Department } from "@/domain/types";
import { DepartmentDialog } from "./DepartmentDialog";
import { ErrorState } from "../shared/ErrorState";

const STATUS_LABEL = { ACTIVE: "운영", CLOSED: "종료" } as const;

export function DepartmentsView() {
  const { data, loading, error, reload } = useResource<Department[]>("/api/departments");
  const [dialog, setDialog] = useState<{ open: boolean; dept: Department | null }>({ open: false, dept: null });
  const { toast } = useFeedback();

  const columns = useMemo<Column<Department>[]>(
    () => [
      { key: "code", header: "조직 코드", width: "140px", value: (r) => r.code, render: (r) => <span className="mono cell-strong">{r.code}</span>, filter: "text" },
      { key: "name", header: "조직 이름", value: (r) => r.name, render: (r) => <b className="cell-strong">{r.name}</b>, filter: "text" },
      {
        key: "team",
        header: "GitHub 팀",
        width: "220px",
        value: (r) => r.gitTeamSlug,
        label: (v) => (v ? String(v) : "미지정"),
        render: (r) =>
          r.gitTeamSlug ? (
            <span className="git-cell">
              <GithubIcon size={14} />
              <span className="mono">{r.gitTeamSlug}</span>
            </span>
          ) : (
            <span className="subtle">미지정</span>
          ),
        filter: "select",
      },
      { key: "members", header: "재직 인원", width: "100px", align: "right", value: (r) => r.memberCount, render: (r) => <span className="num">{r.memberCount}</span> },
      {
        key: "status",
        header: "상태",
        width: "90px",
        value: (r) => r.status,
        label: (v) => STATUS_LABEL[v as Department["status"]] ?? String(v),
        render: (r) => <StatusBadge status={r.status} label={STATUS_LABEL[r.status]} />,
        filter: "select",
        groupable: true,
      },
    ],
    [],
  );

  return (
    <div className="page">
      <PageHeader
        title="조직"
        description="조직마다 GitHub 팀을 하나 연결합니다. 사용자를 등록하거나 조직을 옮기면 해당 팀으로 자동 등록·이동됩니다."
        actions={
          <Button variant="primary" icon={<Plus size={16} />} onClick={() => setDialog({ open: true, dept: null })}>
            조직 등록
          </Button>
        }
      />
      {error ? (
        <ErrorState message={error.message} onRetry={reload} />
      ) : (
        <DataTable
          rows={data ?? []}
          columns={columns}
          loading={loading && !data}
          rowKey={(r) => r.code}
          initialSort={{ key: "code", dir: "asc" }}
          searchPlaceholder="조직 코드, 이름, 팀 검색"
          onRowClick={(r) => setDialog({ open: true, dept: r })}
          rowMenuTitle={(r) => `${r.code} · ${r.name}`}
          rowMenu={(r) => [
            { label: "수정", icon: <Pencil size={15} />, onSelect: () => setDialog({ open: true, dept: r }) },
          ]}
          empty={
            <div className="empty-state">
              <span className="empty-state__icon"><Network size={22} /></span>
              <p>등록된 조직이 없습니다.</p>
              <Button variant="primary" size="sm" icon={<Plus size={14} />} onClick={() => setDialog({ open: true, dept: null })}>
                조직 등록
              </Button>
            </div>
          }
        />
      )}
      <DepartmentDialog
        open={dialog.open}
        department={dialog.dept}
        onClose={() => setDialog({ open: false, dept: null })}
        onSaved={(d, created) => {
          setDialog({ open: false, dept: null });
          void reload();
          toast("success", `${d.name} ${created ? "등록됨" : "수정됨"}`, d.gitTeamSlug ? `GitHub 팀 ${d.gitTeamSlug}` : undefined);
        }}
      />
    </div>
  );
}
