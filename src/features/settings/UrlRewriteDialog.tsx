"use client";

import { useEffect, useState, type FormEvent } from "react";
import { ArrowRight, Globe, Server, Shuffle } from "lucide-react";
import { Dialog } from "@/components/overlay/Dialog";
import { Button } from "@/components/form/Button";
import { TextField } from "@/components/form/Field";
import { api } from "@/lib/api-client";
import type { UrlRewrite } from "@/domain/types";
import { useApiAction } from "../useApiAction";

interface Props {
  open: boolean;
  rule?: UrlRewrite | null;
  onClose: () => void;
  onSaved: (rule: UrlRewrite, created: boolean) => void;
}

const EMPTY = { name: "", internalBase: "", externalBase: "" };

export function UrlRewriteDialog({ open, rule, onClose, onSaved }: Props) {
  const [form, setForm] = useState(EMPTY);
  const { run, pending, fieldErrors } = useApiAction();
  const editing = !!rule;

  useEffect(() => {
    if (open) setForm(rule ? { name: rule.name, internalBase: rule.internalBase, externalBase: rule.externalBase } : EMPTY);
  }, [open, rule]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const saved = await run(() => (editing ? api.patch<UrlRewrite>(`/api/url-rewrites/${rule!.id}`, form) : api.post<UrlRewrite>("/api/url-rewrites", form)));
    if (saved) onSaved(saved, !editing);
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      icon={<Shuffle size={20} />}
      title={editing ? "URL 대치 규칙 수정" : "URL 대치 규칙 추가"}
      description="공유기 포트포워딩처럼 밖에서 보이는 주소가 다를 때, 외부 접속자에게 내부 주소 대신 외부 주소를 보여 줍니다."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            취소
          </Button>
          <Button variant="primary" type="submit" form="url-form" loading={pending}>
            {editing ? "수정" : "추가"}
          </Button>
        </>
      }
    >
      <form id="url-form" className="form-grid" onSubmit={submit}>
        <TextField label="이름" required value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} error={fieldErrors.name} maxLength={100} placeholder="예) 코드서버 본사 공유기" className="span-2" />
        <TextField
          label="내부 주소"
          required
          value={form.internalBase}
          onChange={(e) => setForm((f) => ({ ...f, internalBase: e.target.value }))}
          error={fieldErrors.internalBase}
          placeholder="http://192.168.0.10:3000"
          hint="사내망에서 쓰는 주소"
          leading={<Server size={15} />}
          className="span-2"
          inputMode="url"
        />
        <TextField
          label="외부 주소"
          required
          value={form.externalBase}
          onChange={(e) => setForm((f) => ({ ...f, externalBase: e.target.value }))}
          error={fieldErrors.externalBase}
          placeholder="https://code.dongilvision.com:8443"
          hint="공유기를 거쳐 밖에서 접속하는 주소"
          leading={<Globe size={15} />}
          className="span-2"
          inputMode="url"
        />
        {form.internalBase && form.externalBase && (
          <div className="url-pair span-2" aria-hidden>
            <span className="mono">{form.internalBase}/…</span>
            <ArrowRight size={15} />
            <span className="mono">{form.externalBase}/…</span>
          </div>
        )}
      </form>
    </Dialog>
  );
}
