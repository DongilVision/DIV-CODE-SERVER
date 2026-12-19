"use client";

import { useMemo, useState } from "react";
import { Copy, Download, Monitor, Pencil, Plus } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/form/Button";
import { DataTable, type Column } from "@/components/data/DataTable";
import { useFeedback } from "@/components/feedback/FeedbackProvider";
import { copyText } from "@/lib/clipboard";
import { formatDate } from "@/lib/format";
import { useResource } from "@/lib/use-resource";
import type { Asset } from "@/domain/types";
import { AssetDialog } from "./AssetDialog";
import { ErrorState } from "../shared/ErrorState";

/** 세부규격 첫 줄 (표에는 한 줄만, 나머지는 줄 수로) */
function specSummary(spec: string | null): { first: string; more: number } {
  const lines = (spec ?? "").split("\n").map((l) => l.trim()).filter(Boolean);
  return { first: lines[0] ?? "", more: Math.max(0, lines.length - 1) };
}

export function AssetsView() {
  const { data, loading, error, reload } = useResource<Asset[]>("/api/assets");
  const [dialog, setDialog] = useState<{ open: boolean; asset: Asset | null }>({ open: false, asset: null });
  const { toast } = useFeedback();

  const columns = useMemo<Column<Asset>[]>(
    () => [
      { key: "assetNo", header: "관리번호", width: "130px", value: (r) => r.assetNo, render: (r) => <b className="mono">{r.assetNo}</b>, filter: "text" },
      { key: "name", header: "품명", width: "180px", value: (r) => r.name, render: (r) => <b className="cell-strong">{r.name}</b>, filter: "select", groupable: true },
      { key: "purpose", header: "용도", width: "120px", value: (r) => r.purpose, label: (v) => (v ? String(v) : "미지정"), render: (r) => r.purpose ?? <span className="muted">-</span>, filter: "select", groupable: true },
      {
        key: "manager",
        header: "관리자",
        width: "140px",
        value: (r) => r.managerName ?? r.managerEmpNo,
        label: (v) => (v ? String(v) : "미지정"),
        render: (r) => (r.managerEmpNo ? <span title={`사번 ${r.managerEmpNo}`}>{r.managerName ?? r.managerEmpNo}</span> : <span className="muted">미지정</span>),
        filter: "select",
        groupable: true,
      },
      { key: "serial", header: "시리얼 (MAC)", width: "200px", value: (r) => r.serial, render: (r) => <span className="mono muted">{r.serial}</span>, filter: "text" },
      {
        key: "spec",
        header: "세부규격",
        value: (r) => r.spec,
        render: (r) => {
          const s = specSummary(r.spec);
          return (
            <span className="muted" title={r.spec ?? undefined}>
              {s.first}
              {s.more > 0 && <span className="subtle"> 외 {s.more}줄</span>}
            </span>
          );
        },
      },
      { key: "updatedAt", header: "수정일", width: "120px", value: (r) => r.updatedAt, render: (r) => <span className="muted">{formatDate(r.updatedAt)}</span> },
    ],
    [],
  );

  return (
    <div className="page">
      <PageHeader
        title="재물관리"
        description="회사 물품을 관리번호로 관리합니다. 용도 · 관리자 · 시리얼(MAC) · 세부규격을 적어 둡니다."
        actions={
          <>
            {/* 서버가 만든 .xlsx 를 바로 받는다 (전체 목록) */}
            <a className="btn btn--secondary btn--md" href="/api/assets/export" download>
              <Download size={16} />
              엑셀 내보내기
            </a>
            <Button variant="primary" icon={<Plus size={16} />} onClick={() => setDialog({ open: true, asset: null })}>
              재물 등록
            </Button>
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
          rowKey={(r) => String(r.id)}
          initialSort={{ key: "assetNo", dir: "asc" }}
          searchPlaceholder="관리번호, 품명, 용도, 관리자, 시리얼, 규격 검색"
          onRowClick={(r) => setDialog({ open: true, asset: r })}
          rowMenuTitle={(r) => `${r.assetNo} · ${r.name}`}
          rowMenu={(r) => [
            { label: "관리번호 복사", icon: <Copy size={15} />, onSelect: async () => ((await copyText(r.assetNo)) ? toast("success", `${r.assetNo} 복사됨`) : toast("error", "복사하지 못했습니다")) },
            ...(r.serial
              ? [{ label: "시리얼 복사", icon: <Copy size={15} />, onSelect: async () => ((await copyText(r.serial!)) ? toast("success", "시리얼 복사됨") : toast("error", "복사하지 못했습니다")) }]
              : []),
            { label: "수정", icon: <Pencil size={15} />, onSelect: () => setDialog({ open: true, asset: r }) },
          ]}
          empty={
            <div className="empty-state">
              <span className="empty-state__icon"><Monitor size={22} /></span>
              <p>등록된 재물이 없습니다.</p>
              <Button variant="primary" size="sm" icon={<Plus size={14} />} onClick={() => setDialog({ open: true, asset: null })}>
                첫 재물 등록
              </Button>
            </div>
          }
        />
      )}

      <AssetDialog
        open={dialog.open}
        asset={dialog.asset}
        onClose={() => setDialog({ open: false, asset: null })}
        onSaved={(a, created) => {
          setDialog({ open: false, asset: null });
          void reload();
          toast("success", `${a.assetNo} ${created ? "등록됨" : "수정됨"}`);
        }}
        onDeleted={(a) => {
          setDialog({ open: false, asset: null });
          void reload();
          toast("success", `${a.assetNo} 지움`);
        }}
      />
    </div>
  );
}
