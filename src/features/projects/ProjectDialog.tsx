"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { FolderKanban } from "lucide-react";
import { Dialog } from "@/components/overlay/Dialog";
import { Button } from "@/components/form/Button";
import { SelectField, TextAreaField, TextField } from "@/components/form/Field";
import { SegmentedControl } from "@/components/form/SegmentedControl";
import { api } from "@/lib/api-client";
import { currentYearKST, yearToYY } from "@/domain/codes";
import type { Customer, Project, ProjectStatus } from "@/domain/types";
import { useApiAction } from "../useApiAction";

interface Props {
  open: boolean;
  project?: Project | null;
  customers: Customer[];
  defaultCustomerCode?: string;
  onClose: () => void;
  onSaved: (project: Project, created: boolean) => void;
}

const STATUS_OPTIONS: { value: ProjectStatus; label: string }[] = [
  { value: "PLANNED", label: "계획" },
  { value: "ACTIVE", label: "진행" },
  { value: "CLOSED", label: "종료" },
];

export function ProjectDialog({ open, project, customers, defaultCustomerCode, onClose, onSaved }: Props) {
  const thisYear = currentYearKST();
  const empty = useMemo(
    () => ({
      customerCode: defaultCustomerCode ?? "",
      name: "",
      year: String(thisYear),
      pmEmpNo: "",
      startDate: "",
      endDate: "",
      status: "PLANNED" as ProjectStatus,
      memo: "",
    }),
    [defaultCustomerCode, thisYear],
  );
  const [form, setForm] = useState(empty);
  const { run, pending, fieldErrors } = useApiAction();
  const editing = !!project;

  useEffect(() => {
    if (!open) return;
    setForm(
      project
        ? {
            customerCode: project.customerCode,
            name: project.name,
            year: String(thisYear),
            pmEmpNo: project.pmEmpNo ?? "",
            startDate: project.startDate ?? "",
            endDate: project.endDate ?? "",
            status: project.status,
            memo: project.memo ?? "",
          }
        : empty,
    );
  }, [open, project, empty, thisYear]);

  const set = (k: keyof typeof empty) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const activeCustomers = customers.filter((c) => c.status === "ACTIVE" || c.code === form.customerCode);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const common = { name: form.name, pmEmpNo: form.pmEmpNo, startDate: form.startDate, endDate: form.endDate, status: form.status, memo: form.memo };
    const saved = await run(() =>
      editing
        ? api.patch<Project>(`/api/projects/${project!.code}`, common)
        : api.post<Project>("/api/projects", { ...common, customerCode: form.customerCode, year: Number(form.year) }),
    );
    if (saved) onSaved(saved, !editing);
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="lg"
      icon={<FolderKanban size={20} />}
      title={editing ? "프로젝트 수정" : "프로젝트 등록"}
      description={
        editing ? (
          <>
            코드 <b className="mono">{project!.code}</b> 와 고객사는 바뀌지 않습니다.
          </>
        ) : (
          <>
            저장하면 <b className="mono">P{yearToYY(Number(form.year) || thisYear)}</b> 로 시작하는 프로젝트 코드가 연도별 일련번호로 발급됩니다.
          </>
        )
      }
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            취소
          </Button>
          <Button variant="primary" type="submit" form="project-form" loading={pending}>
            {editing ? "수정" : "등록하고 코드 발급"}
          </Button>
        </>
      }
    >
      <form id="project-form" className="form-grid" onSubmit={submit}>
        <SelectField
          label="고객사"
          required
          disabled={editing}
          value={form.customerCode}
          onChange={set("customerCode")}
          error={fieldErrors.customerCode}
          placeholder={activeCustomers.length ? "고객사 선택" : "먼저 고객사를 등록하세요"}
          options={activeCustomers.map((c) => ({ value: c.code, label: `${c.code} · ${c.name}` }))}
        />
        <SelectField
          label="코드 연도"
          disabled={editing}
          value={form.year}
          onChange={set("year")}
          hint="보통 올해로 둡니다"
          options={[thisYear + 1, thisYear, thisYear - 1].map((y) => ({ value: String(y), label: `${y}년 (P${yearToYY(y)}xxx)` }))}
        />
        <TextField label="프로젝트명" required value={form.name} onChange={set("name")} error={fieldErrors.name} maxLength={200} placeholder="예) 2공장 비전검사 고도화" className="span-2" />
        <TextField label="PM (사번)" value={form.pmEmpNo} onChange={set("pmEmpNo")} error={fieldErrors.pmEmpNo} maxLength={20} placeholder="E10234" />
        <div className="field">
          <span className="field__label">상태</span>
          <SegmentedControl ariaLabel="프로젝트 상태" value={form.status} onChange={(status) => setForm((f) => ({ ...f, status }))} options={STATUS_OPTIONS} />
        </div>
        <TextField label="시작일" type="date" value={form.startDate} onChange={set("startDate")} error={fieldErrors.startDate} />
        <TextField label="종료일" type="date" value={form.endDate} onChange={set("endDate")} error={fieldErrors.endDate} min={form.startDate || undefined} />
        <TextAreaField label="메모" value={form.memo} onChange={set("memo")} error={fieldErrors.memo} maxLength={2000} rows={3} className="span-2" />
      </form>
    </Dialog>
  );
}
