"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Building2, Copy, FolderKanban, Pencil, Plus, Power, RotateCcw } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/form/Button";
import { DataTable, type Column } from "@/components/data/DataTable";
import { StatusBadge } from "@/components/data/StatusBadge";
import { CodeChip } from "@/components/data/CodeChip";
import { useFeedback } from "@/components/feedback/FeedbackProvider";
import { useConfirm } from "@/components/overlay/ConfirmProvider";
import { api } from "@/lib/api-client";
import { copyText } from "@/lib/clipboard";
import { formatDate } from "@/lib/format";
import { useResource } from "@/lib/use-resource";
import { CUSTOMER_STATUS_LABEL, type Customer, type CustomerStatus } from "@/domain/types";
import { CustomerDialog } from "./CustomerDialog";
import { ErrorState } from "../shared/ErrorState";

export function CustomersView() {
  const { data, loading, error, reload } = useResource<Customer[]>("/api/customers");
  const [dialog, setDialog] = useState<{ open: boolean; customer: Customer | null }>({ open: false, customer: null });
  const { toast, snackbar } = useFeedback();
  const confirm = useConfirm();
  const router = useRouter();

  const columns = useMemo<Column<Customer>[]>(
    () => [
      { key: "code", header: "코드", width: "130px", value: (r) => r.code, render: (r) => <CodeChip code={r.code} />, filter: "text" },
      { key: "name", header: "고객사명", value: (r) => r.name, render: (r) => <b className="cell-strong">{r.name}</b>, filter: "text" },
      { key: "bizNo", header: "사업자번호", width: "150px", value: (r) => r.bizNo, render: (r) => <span className="mono muted">{r.bizNo}</span> },
      { key: "salesOwner", header: "담당 영업", width: "120px", value: (r) => r.salesOwner, filter: "select", groupable: true, label: (v) => (v ? String(v) : "미지정") },
      { key: "projectCount", header: "프로젝트", width: "100px", align: "right", value: (r) => r.projectCount, render: (r) => <span className="num">{r.projectCount}</span> },
      {
        key: "status",
        header: "상태",
        width: "100px",
        value: (r) => r.status,
        label: (v) => CUSTOMER_STATUS_LABEL[v as CustomerStatus] ?? String(v),
        render: (r) => <StatusBadge status={r.status} label={CUSTOMER_STATUS_LABEL[r.status]} />,
        filter: "select",
        groupable: true,
      },
      { key: "createdAt", header: "등록일", width: "120px", value: (r) => r.createdAt, render: (r) => <span className="muted">{formatDate(r.createdAt)}</span> },
    ],
    [],
  );

  async function changeStatus(c: Customer, status: CustomerStatus) {
    if (status === "CLOSED") {
      const ok = await confirm({
        title: `${c.name} 고객사를 종료할까요?`,
        message: "종료된 고객사에는 새 프로젝트를 만들 수 없습니다. 코드는 그대로 남고 언제든 다시 활성으로 바꿀 수 있습니다.",
        confirmLabel: "종료",
        tone: "danger",
      });
      if (!ok) return;
    }
    try {
      await api.patch(`/api/customers/${c.code}`, { status });
      toast("success", `${c.code} ${CUSTOMER_STATUS_LABEL[status]} 처리됨`);
      void reload();
    } catch (e) {
      toast("error", "상태를 바꾸지 못했습니다", e instanceof Error ? e.message : undefined);
    }
  }

  return (
    <div className="page">
      <PageHeader
        title="고객사"
        description="고객사 코드는 코드서버에서만 발급합니다. 종료해도 코드는 지우지 않고 재사용하지 않습니다."
        actions={
          <Button variant="primary" icon={<Plus size={16} />} onClick={() => setDialog({ open: true, customer: null })}>
            고객사 등록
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
          initialSort={{ key: "code", dir: "desc" }}
          searchPlaceholder="코드, 고객사명, 사업자번호 검색"
          onRowClick={(r) => setDialog({ open: true, customer: r })}
          rowMenuTitle={(r) => `${r.code} · ${r.name}`}
          rowMenu={(r) => [
            { label: "코드 복사", icon: <Copy size={15} />, onSelect: async () => ((await copyText(r.code)) ? toast("success", `${r.code} 복사됨`) : toast("error", "복사하지 못했습니다")) },
            { label: "수정", icon: <Pencil size={15} />, onSelect: () => setDialog({ open: true, customer: r }) },
            { label: "프로젝트 보기", icon: <FolderKanban size={15} />, onSelect: () => router.push(`/projects?customer=${r.code}`) },
            "separator",
            r.status === "ACTIVE"
              ? { label: "종료", icon: <Power size={15} />, tone: "danger", onSelect: () => changeStatus(r, "CLOSED") }
              : { label: "다시 활성", icon: <RotateCcw size={15} />, onSelect: () => changeStatus(r, "ACTIVE") },
          ]}
          empty={
            <div className="empty-state">
              <span className="empty-state__icon"><Building2 size={22} /></span>
              <p>등록된 고객사가 없습니다.</p>
              <Button variant="primary" size="sm" icon={<Plus size={14} />} onClick={() => setDialog({ open: true, customer: null })}>
                첫 고객사 등록
              </Button>
            </div>
          }
        />
      )}

      <CustomerDialog
        open={dialog.open}
        customer={dialog.customer}
        onClose={() => setDialog({ open: false, customer: null })}
        onSaved={(c, created) => {
          setDialog({ open: false, customer: null });
          void reload();
          if (created) {
            snackbar(
              <>
                고객사 코드 <b className="mono">{c.code}</b> 발급됨
              </>,
              { label: "복사", onClick: () => void copyText(c.code).then((ok) => ok && toast("success", `${c.code} 복사됨`)) },
            );
          } else toast("success", `${c.code} 수정됨`);
        }}
      />
    </div>
  );
}
