"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Tags } from "lucide-react";
import { Dialog } from "@/components/overlay/Dialog";
import { Button } from "@/components/form/Button";
import { TextAreaField, TextField } from "@/components/form/Field";
import { SegmentedControl } from "@/components/form/SegmentedControl";
import { api } from "@/lib/api-client";
import type { DerivedCode, DerivedStatus } from "@/domain/types";
import { useApiAction } from "../useApiAction";

interface Props {
  open: boolean;
  projectCode: string;
  derived?: DerivedCode | null;
  onClose: () => void;
  onSaved: (d: DerivedCode, created: boolean) => void;
}

export function DerivedDialog({ open, projectCode, derived, onClose, onSaved }: Props) {
  const [form, setForm] = useState({ name: "", suffix: "", memo: "", status: "ACTIVE" as DerivedStatus });
  const { run, pending, fieldErrors } = useApiAction();
  const editing = !!derived;

  useEffect(() => {
    if (!open) return;
    setForm(
      derived
        ? { name: derived.name, suffix: derived.suffix, memo: derived.memo ?? "", status: derived.status }
        : { name: "", suffix: "", memo: "", status: "ACTIVE" },
    );
  }, [open, derived]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const saved = await run(() =>
      editing
        ? api.patch<DerivedCode>(`/api/derived-codes/${derived!.code}`, { name: form.name, memo: form.memo, status: form.status })
        : api.post<DerivedCode>(`/api/projects/${projectCode}/derived`, { name: form.name, suffix: form.suffix, memo: form.memo }),
    );
    if (saved) onSaved(saved, !editing);
  }

  const preview = `${projectCode}-${form.suffix ? form.suffix.toUpperCase().padEnd(2, "·") : "??"}`;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      icon={<Tags size={20} />}
      title={editing ? "파생 코드 수정" : "파생 코드 발급"}
      description={editing ? <>코드 <b className="mono">{derived!.code}</b> 는 바뀌지 않습니다.</> : <>프로젝트 <b className="mono">{projectCode}</b> 아래에 <span className="mono">-TT</span> 코드를 만듭니다.</>}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            취소
          </Button>
          <Button variant="primary" type="submit" form="derived-form" loading={pending}>
            {editing ? "수정" : "발급"}
          </Button>
        </>
      }
    >
      <form id="derived-form" className="form-grid" onSubmit={submit}>
        {!editing && (
          <div className="code-preview span-2" aria-live="polite">
            <span className="code-preview__label">발급될 코드</span>
            <span className="code-preview__code mono">{preview}</span>
            <span className="code-preview__hint">{form.suffix ? "지정한 접미어로 발급" : "비어 있는 다음 순서(AA부터)로 자동 발급"}</span>
          </div>
        )}
        <TextField label="이름" required value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} error={fieldErrors.name} maxLength={200} placeholder="예) 1차 납품분, A라인 설비" className={editing ? "span-2" : undefined} />
        {!editing && (
          <TextField
            label="접미어 (선택)"
            value={form.suffix}
            onChange={(e) => setForm((f) => ({ ...f, suffix: e.target.value.replace(/[^a-zA-Z]/g, "").slice(0, 2).toUpperCase() }))}
            error={fieldErrors.suffix}
            placeholder="자동"
            hint="대문자 알파벳 2자리"
            className="mono-input"
          />
        )}
        {editing && (
          <div className="field span-2">
            <span className="field__label">상태</span>
            <SegmentedControl
              ariaLabel="파생 코드 상태"
              value={form.status}
              onChange={(status) => setForm((f) => ({ ...f, status }))}
              options={[
                { value: "ACTIVE", label: "사용" },
                { value: "CLOSED", label: "종료" },
              ]}
            />
          </div>
        )}
        <TextAreaField label="메모" value={form.memo} onChange={(e) => setForm((f) => ({ ...f, memo: e.target.value }))} maxLength={2000} rows={3} className="span-2" />
      </form>
    </Dialog>
  );
}
