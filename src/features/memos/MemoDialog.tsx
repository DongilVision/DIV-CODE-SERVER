"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { StickyNote, Star, Trash2 } from "lucide-react";
import { Dialog } from "@/components/overlay/Dialog";
import { Button } from "@/components/form/Button";
import { FieldShell, SelectField, TextAreaField, TextField } from "@/components/form/Field";
import { SegmentedControl } from "@/components/form/SegmentedControl";
import { useConfirm } from "@/components/overlay/ConfirmProvider";
import { api } from "@/lib/api-client";
import { useResource } from "@/lib/use-resource";
import { MEMO_PRIORITIES, MEMO_PROGRESS_STEPS, PROJECT_STATUS_LABEL, type Memo, type MemoPriority, type Project } from "@/domain/types";
import { useApiAction } from "../useApiAction";

interface Props {
  open: boolean;
  /** null 이면 새 메모 */
  memo: Memo | null;
  onClose: () => void;
  onSaved: (m: Memo, created: boolean) => void;
  onDeleted: (id: number) => void;
}

const EMPTY = { title: "", content: "", priority: "B" as MemoPriority, starred: false, projectCode: "", progress: 0 };

/** 메모 상세 편집: 제목 · 우선순위 · 별표 · 프로젝트 · 내용 */
export function MemoDialog({ open, memo, onClose, onSaved, onDeleted }: Props) {
  const [form, setForm] = useState(EMPTY);
  const { run, pending, fieldErrors } = useApiAction();
  const confirm = useConfirm();
  const projects = useResource<Project[]>(open ? "/api/projects" : null);

  useEffect(() => {
    if (!open) return;
    setForm(
      memo
        ? { title: memo.title, content: memo.content, priority: memo.priority, starred: memo.starred, projectCode: memo.projectCode ?? "", progress: memo.progress }
        : EMPTY,
    );
  }, [open, memo]);

  const projectOptions = useMemo(() => {
    const list = (projects.data ?? []).slice().sort((a, b) => b.code.localeCompare(a.code));
    const opts = [
      { value: "", label: "선택 안 함" },
      ...list.map((p) => ({
        value: p.code,
        label: `${p.code} · ${p.name} (${p.customerName})${p.status === "CLOSED" ? ` · ${PROJECT_STATUS_LABEL.CLOSED}` : ""}`,
      })),
    ];
    // 목록을 아직 못 받았어도 지금 값은 보이게
    if (form.projectCode && !list.some((p) => p.code === form.projectCode)) {
      opts.push({ value: form.projectCode, label: memo?.projectName ? `${form.projectCode} · ${memo.projectName}` : form.projectCode });
    }
    return opts;
  }, [projects.data, form.projectCode, memo]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const body = { ...form, projectCode: form.projectCode || null };
    const saved = await run(() => (memo ? api.patch<Memo>(`/api/memos/${memo.id}`, body) : api.post<Memo>("/api/memos", body)));
    if (saved) onSaved(saved, !memo);
  }

  async function remove() {
    if (!memo) return;
    const yes = await confirm({ title: "메모를 지울까요?", message: `"${memo.title}" 메모를 지웁니다. 되돌릴 수 없습니다.`, confirmLabel: "지우기", tone: "danger" });
    if (!yes) return;
    const done = await run(() => api.delete(`/api/memos/${memo.id}`));
    if (done) onDeleted(memo.id);
  }

  return (
    <Dialog
      open={open}
      title={memo ? "메모 편집" : "새 메모"}
      icon={<StickyNote size={18} />}
      onClose={onClose}
      size="md"
      footer={
        <>
          {memo && (
            <Button variant="ghost" icon={<Trash2 size={15} />} onClick={remove} disabled={pending} className="memo-dialog__delete">
              지우기
            </Button>
          )}
          <Button variant="secondary" onClick={onClose}>
            취소
          </Button>
          <Button variant="primary" type="submit" form="memo-form" loading={pending}>
            저장
          </Button>
        </>
      }
    >
      <form id="memo-form" className="form-grid" onSubmit={submit}>
        <TextField
          label="제목"
          className="span-2"
          value={form.title}
          onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
          error={fieldErrors.title}
          maxLength={200}
          required
          data-autofocus
        />
        <FieldShell label="우선순위" error={fieldErrors.priority} htmlFor="memo-priority">
          <SegmentedControl<MemoPriority>
            ariaLabel="우선순위"
            value={form.priority}
            options={MEMO_PRIORITIES.map((p) => ({ value: p, label: p }))}
            onChange={(priority) => setForm((f) => ({ ...f, priority }))}
          />
        </FieldShell>
        <FieldShell label="별표" htmlFor="memo-star">
          <button
            id="memo-star"
            type="button"
            className={`memo-star memo-star--field${form.starred ? " is-on" : ""}`}
            aria-pressed={form.starred}
            onClick={() => setForm((f) => ({ ...f, starred: !f.starred }))}
          >
            <Star size={18} fill={form.starred ? "currentColor" : "none"} />
            {form.starred ? "별표 있음" : "별표 없음"}
          </button>
        </FieldShell>
        <FieldShell label={`완료율 ${form.progress}%`} error={fieldErrors.progress} htmlFor="memo-progress" className="span-2">
          <div className="memo-progress-field">
            <SegmentedControl<string>
              ariaLabel="완료율"
              value={String(form.progress)}
              options={MEMO_PROGRESS_STEPS.map((p) => ({ value: String(p), label: `${p}%` }))}
              onChange={(v) => setForm((f) => ({ ...f, progress: Number(v) }))}
            />
            <span className="memo-progress" aria-hidden>
              <span className="memo-progress__bar" style={{ width: `${form.progress}%` }} />
            </span>
          </div>
        </FieldShell>
        <SelectField
          label="프로젝트"
          className="span-2"
          value={form.projectCode}
          onChange={(e) => setForm((f) => ({ ...f, projectCode: e.target.value }))}
          options={projectOptions}
          error={fieldErrors.projectCode}
          hint={projects.loading && !projects.data ? "프로젝트 목록을 불러오는 중…" : "이 메모와 관련된 프로젝트 (선택)"}
        />
        <TextAreaField
          label="내용"
          className="span-2"
          rows={8}
          value={form.content}
          onChange={(e) => setForm((f) => ({ ...f, content: e.target.value }))}
          error={fieldErrors.content}
          maxLength={5000}
        />
      </form>
    </Dialog>
  );
}
