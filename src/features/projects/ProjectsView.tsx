"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Copy, ExternalLink, FolderKanban, Pencil, Plus, Tags, X } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/form/Button";
import { DataTable } from "@/components/data/DataTable";
import { useFeedback } from "@/components/feedback/FeedbackProvider";
import { copyText } from "@/lib/clipboard";
import { useResource } from "@/lib/use-resource";
import type { Customer, Project } from "@/domain/types";
import { ProjectDialog } from "./ProjectDialog";
import { projectColumns } from "./project-columns";
import { ErrorState } from "../shared/ErrorState";

export function ProjectsView({ customerCode }: { customerCode?: string }) {
  const url = customerCode ? `/api/projects?customer=${encodeURIComponent(customerCode)}` : "/api/projects";
  const { data, loading, error, reload } = useResource<Project[]>(url);
  const customers = useResource<Customer[]>("/api/customers");
  const [dialog, setDialog] = useState<{ open: boolean; project: Project | null }>({ open: false, project: null });
  const { toast, snackbar } = useFeedback();
  const router = useRouter();

  const customer = useMemo(() => customers.data?.find((c) => c.code === customerCode), [customers.data, customerCode]);
  const columns = useMemo(() => (customerCode ? projectColumns.filter((c) => c.key !== "customer") : projectColumns), [customerCode]);

  return (
    <div className="page">
      <PageHeader
        title="프로젝트"
        description={
          <>
            프로젝트 코드는 <span className="mono">PYYSSS</span> 형식으로 연도별 일련번호가 붙습니다. 행을 누르면 파생 코드를 관리할 수 있습니다.
          </>
        }
        actions={
          <Button variant="primary" icon={<Plus size={16} />} onClick={() => setDialog({ open: true, project: null })}>
            프로젝트 등록
          </Button>
        }
      />

      {customerCode && (
        <div className="scope-banner">
          <span>
            고객사 <b className="mono">{customerCode}</b> {customer?.name} 의 프로젝트만 보고 있습니다.
          </span>
          <Link href="/projects" className="scope-banner__clear">
            <X size={14} /> 전체 보기
          </Link>
        </div>
      )}

      {error ? (
        <ErrorState message={error.message} onRetry={reload} />
      ) : (
        <DataTable
          rows={data ?? []}
          columns={columns}
          loading={loading && !data}
          rowKey={(r) => r.code}
          initialSort={{ key: "code", dir: "desc" }}
          searchPlaceholder="코드, 프로젝트명, 고객사 검색"
          onRowClick={(r) => router.push(`/projects/${r.code}`)}
          rowMenuTitle={(r) => `${r.code} · ${r.name}`}
          rowMenu={(r) => [
            { label: "코드 복사", icon: <Copy size={15} />, onSelect: async () => ((await copyText(r.code)) ? toast("success", `${r.code} 복사됨`) : toast("error", "복사하지 못했습니다")) },
            { label: "상세·파생 코드", icon: <Tags size={15} />, onSelect: () => router.push(`/projects/${r.code}`) },
            { label: "수정", icon: <Pencil size={15} />, onSelect: () => setDialog({ open: true, project: r }) },
            "separator",
            { label: "고객사 프로젝트만 보기", icon: <ExternalLink size={15} />, onSelect: () => router.push(`/projects?customer=${r.customerCode}`) },
          ]}
          empty={
            <div className="empty-state">
              <span className="empty-state__icon"><FolderKanban size={22} /></span>
              <p>등록된 프로젝트가 없습니다.</p>
              <Button variant="primary" size="sm" icon={<Plus size={14} />} onClick={() => setDialog({ open: true, project: null })}>
                프로젝트 등록
              </Button>
            </div>
          }
        />
      )}

      <ProjectDialog
        open={dialog.open}
        project={dialog.project}
        customers={customers.data ?? []}
        defaultCustomerCode={customerCode}
        onClose={() => setDialog({ open: false, project: null })}
        onSaved={(p, created) => {
          setDialog({ open: false, project: null });
          void reload();
          if (created)
            snackbar(
              <>
                프로젝트 코드 <b className="mono">{p.code}</b> 발급됨
              </>,
              { label: "열기", onClick: () => router.push(`/projects/${p.code}`) },
            );
          else toast("success", `${p.code} 수정됨`);
        }}
      />
    </div>
  );
}
