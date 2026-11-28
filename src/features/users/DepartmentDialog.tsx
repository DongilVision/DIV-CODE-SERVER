"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Network } from "lucide-react";
import { Dialog } from "@/components/overlay/Dialog";
import { Button } from "@/components/form/Button";
import { TextField } from "@/components/form/Field";
import { SegmentedControl } from "@/components/form/SegmentedControl";
import { GithubIcon } from "@/components/data/GithubIcon";
import { api } from "@/lib/api-client";
import type { Department } from "@/domain/types";
import { useApiAction } from "../useApiAction";

interface Props {
  open: boolean;
  department?: Department | null;
  onClose: () => void;
  onSaved: (d: Department, created: boolean) => void;
}

const EMPTY = { code: "", name: "", gitTeamSlug: "", status: "ACTIVE" as Department["status"] };

export function DepartmentDialog({ open, department, onClose, onSaved }: Props) {
  const [form, setForm] = useState(EMPTY);
  const { run, pending, fieldErrors } = useApiAction();
  const editing = !!department;

  useEffect(() => {
    if (!open) return;
    setForm(department ? { code: department.code, name: department.name, gitTeamSlug: department.gitTeamSlug ?? "", status: department.status } : EMPTY);
  }, [open, department]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const saved = await run(() =>
      editing
        ? api.patch<Department>(`/api/departments/${department!.code}`, { name: form.name, gitTeamSlug: form.gitTeamSlug, status: form.status })
        : api.post<Department>("/api/departments", { code: form.code, name: form.name, gitTeamSlug: form.gitTeamSlug }),
    );
    if (saved) onSaved(saved, !editing);
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      icon={<Network size={20} />}
      title={editing ? "조직 수정" : "조직 등록"}
      description="조직에 GitHub 팀을 지정하면 소속 사용자의 Git ID가 그 팀에 자동으로 등록됩니다."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            취소
          </Button>
          <Button variant="primary" type="submit" form="dept-form" loading={pending}>
            {editing ? "수정" : "등록"}
          </Button>
        </>
      }
    >
      <form id="dept-form" className="form-grid" onSubmit={submit}>
        <TextField label="조직 코드" required disabled={editing} value={form.code} onChange={(e) => setForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))} error={fieldErrors.code} maxLength={20} placeholder="VISION" className="mono-input mono-input--loose" />
        <TextField label="조직 이름" required value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} error={fieldErrors.name} maxLength={100} placeholder="비전개발팀" />
        <TextField
          label="GitHub 팀 slug"
          value={form.gitTeamSlug}
          onChange={(e) => setForm((f) => ({ ...f, gitTeamSlug: e.target.value.toLowerCase() }))}
          error={fieldErrors.gitTeamSlug}
          maxLength={100}
          placeholder="vision-dev"
          hint="github.com/orgs/DongilVision/teams/ 뒤에 오는 이름"
          leading={<GithubIcon size={15} />}
          className="span-2"
        />
        {editing && (
          <div className="field span-2">
            <span className="field__label">상태</span>
            <SegmentedControl
              ariaLabel="조직 상태"
              value={form.status}
              onChange={(status) => setForm((f) => ({ ...f, status }))}
              options={[
                { value: "ACTIVE", label: "운영" },
                { value: "CLOSED", label: "종료" },
              ]}
            />
          </div>
        )}
      </form>
    </Dialog>
  );
}
