import Link from "next/link";
import { CodeChip } from "@/components/data/CodeChip";
import { StatusBadge } from "@/components/data/StatusBadge";
import type { Column } from "@/components/data/DataTable";
import { formatDate } from "@/lib/format";
import { DERIVED_STATUS_LABEL, type DerivedCode, type DerivedStatus } from "@/domain/types";

export function derivedColumns(withProject: boolean): Column<DerivedCode>[] {
  const cols: Column<DerivedCode>[] = [
    { key: "code", header: "코드", width: "150px", value: (r) => r.code, render: (r) => <CodeChip code={r.code} />, filter: "text" },
    { key: "suffix", header: "접미어", width: "90px", value: (r) => r.suffix, render: (r) => <span className="mono suffix-tag">{r.suffix}</span> },
    { key: "name", header: "이름", value: (r) => r.name, render: (r) => <b className="cell-strong">{r.name}</b>, filter: "text" },
    {
      key: "status",
      header: "상태",
      width: "90px",
      value: (r) => r.status,
      label: (v) => DERIVED_STATUS_LABEL[v as DerivedStatus] ?? String(v),
      render: (r) => <StatusBadge status={r.status} label={DERIVED_STATUS_LABEL[r.status]} />,
      filter: "select",
      groupable: true,
    },
    { key: "createdAt", header: "발급일", width: "120px", value: (r) => r.createdAt, render: (r) => <span className="muted">{formatDate(r.createdAt)}</span> },
  ];
  if (withProject) {
    cols.splice(1, 0, {
      key: "project",
      header: "프로젝트",
      width: "120px",
      value: (r) => r.projectCode,
      render: (r) => (
        <Link href={`/projects/${r.projectCode}`} className="cell-link mono" onClick={(e) => e.stopPropagation()}>
          {r.projectCode}
        </Link>
      ),
      filter: "select",
      groupable: true,
    });
  }
  return cols;
}
