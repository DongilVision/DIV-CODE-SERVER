import Link from "next/link";
import { CodeChip } from "@/components/data/CodeChip";
import { StatusBadge } from "@/components/data/StatusBadge";
import type { Column } from "@/components/data/DataTable";
import { formatPeriod } from "@/lib/format";
import { PROJECT_STATUS_LABEL, type Project, type ProjectStatus } from "@/domain/types";

export const projectColumns: Column<Project>[] = [
  { key: "code", header: "코드", width: "130px", value: (r) => r.code, render: (r) => <CodeChip code={r.code} />, filter: "text" },
  {
    key: "year",
    header: "연도",
    width: "80px",
    value: (r) => `20${r.code.slice(1, 3)}`,
    filter: "select",
    groupable: true,
    label: (v) => `${v}년`,
  },
  { key: "name", header: "프로젝트명", value: (r) => r.name, render: (r) => <b className="cell-strong">{r.name}</b>, filter: "text" },
  {
    key: "customer",
    header: "고객사",
    value: (r) => `${r.customerCode} · ${r.customerName}`,
    render: (r) => (
      <Link href={`/projects?customer=${r.customerCode}`} className="cell-link" onClick={(e) => e.stopPropagation()}>
        <span className="mono subtle">{r.customerCode}</span> {r.customerName}
      </Link>
    ),
    filter: "select",
    groupable: true,
  },
  { key: "pm", header: "PM", width: "100px", value: (r) => r.pmEmpNo, filter: "select", groupable: true, label: (v) => (v ? String(v) : "미지정") },
  { key: "period", header: "기간", width: "210px", value: (r) => r.startDate ?? "", render: (r) => <span className="muted num">{formatPeriod(r.startDate, r.endDate)}</span> },
  { key: "derived", header: "파생", width: "70px", align: "right", value: (r) => r.derivedCount, render: (r) => <span className="num">{r.derivedCount}</span> },
  {
    key: "status",
    header: "상태",
    width: "90px",
    value: (r) => r.status,
    label: (v) => PROJECT_STATUS_LABEL[v as ProjectStatus] ?? String(v),
    render: (r) => <StatusBadge status={r.status} label={PROJECT_STATUS_LABEL[r.status]} />,
    filter: "select",
    groupable: true,
  },
];
