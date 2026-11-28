"use client";

import { useMemo } from "react";
import { useRouter } from "next/navigation";
import { Copy, FolderKanban, Tags } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { DataTable } from "@/components/data/DataTable";
import { useFeedback } from "@/components/feedback/FeedbackProvider";
import { copyText } from "@/lib/clipboard";
import { useResource } from "@/lib/use-resource";
import type { DerivedCode } from "@/domain/types";
import { derivedColumns } from "./derived-columns";
import { ErrorState } from "../shared/ErrorState";

export function DerivedCodesView() {
  const { data, loading, error, reload } = useResource<DerivedCode[]>("/api/derived-codes");
  const { toast } = useFeedback();
  const router = useRouter();
  const columns = useMemo(() => derivedColumns(true), []);

  return (
    <div className="page">
      <PageHeader
        title="파생 코드"
        description={
          <>
            모든 프로젝트의 파생 코드(<span className="mono">PYYSSS-TT</span>)입니다. 발급은 각 프로젝트 화면에서 합니다.
          </>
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
          initialGroup="project"
          searchPlaceholder="코드, 이름, 프로젝트 검색"
          onRowClick={(r) => router.push(`/projects/${r.projectCode}`)}
          rowMenuTitle={(r) => r.code}
          rowMenu={(r) => [
            { label: "코드 복사", icon: <Copy size={15} />, onSelect: async () => ((await copyText(r.code)) ? toast("success", `${r.code} 복사됨`) : toast("error", "복사하지 못했습니다")) },
            { label: "프로젝트 열기", icon: <FolderKanban size={15} />, onSelect: () => router.push(`/projects/${r.projectCode}`) },
          ]}
          empty={
            <div className="empty-state">
              <span className="empty-state__icon"><Tags size={22} /></span>
              <p>발급된 파생 코드가 없습니다. 프로젝트 화면에서 발급하세요.</p>
            </div>
          }
        />
      )}
    </div>
  );
}
