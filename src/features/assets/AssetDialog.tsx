"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Monitor, Trash2 } from "lucide-react";
import { Dialog } from "@/components/overlay/Dialog";
import { Button } from "@/components/form/Button";
import { SelectField, TextAreaField, TextField } from "@/components/form/Field";
import { useConfirm } from "@/components/overlay/ConfirmProvider";
import { api } from "@/lib/api-client";
import { useResource } from "@/lib/use-resource";
import type { Asset, User } from "@/domain/types";
import { useApiAction } from "../useApiAction";

interface Props {
  open: boolean;
  /** 있으면 수정, 없으면 등록 */
  asset: Asset | null;
  onClose: () => void;
  onSaved: (a: Asset, created: boolean) => void;
  onDeleted: (a: Asset) => void;
}

const EMPTY = { assetNo: "", name: "", purpose: "", managerEmpNo: "", serial: "", spec: "" };

/** 재물 등록 · 수정: 관리번호 · 품명 · 용도 · 관리자 · 시리얼(MAC) · 세부규격 */
export function AssetDialog({ open, asset, onClose, onSaved, onDeleted }: Props) {
  const [form, setForm] = useState(EMPTY);
  const { run, pending, fieldErrors } = useApiAction();
  const confirm = useConfirm();
  const users = useResource<User[]>(open ? "/api/users" : null);
  const editing = !!asset;

  useEffect(() => {
    if (!open) return;
    setForm(
      asset
        ? { assetNo: asset.assetNo, name: asset.name, purpose: asset.purpose ?? "", managerEmpNo: asset.managerEmpNo ?? "", serial: asset.serial ?? "", spec: asset.spec ?? "" }
        : EMPTY,
    );
  }, [open, asset]);

  const managerOptions = useMemo(() => {
    const list = (users.data ?? []).filter((u) => u.status === "ACTIVE" || u.empNo === form.managerEmpNo).sort((a, b) => a.name.localeCompare(b.name, "ko"));
    const opts = [{ value: "", label: "미지정" }, ...list.map((u) => ({ value: u.empNo, label: `${u.name} (${u.empNo})${u.deptName ? ` · ${u.deptName}` : ""}` }))];
    // 목록을 아직 못 받았어도 지금 값은 보이게
    if (form.managerEmpNo && !list.some((u) => u.empNo === form.managerEmpNo)) {
      opts.push({ value: form.managerEmpNo, label: asset?.managerName ? `${asset.managerName} (${form.managerEmpNo})` : form.managerEmpNo });
    }
    return opts;
  }, [users.data, form.managerEmpNo, asset]);

  const set = (k: keyof typeof EMPTY) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    const saved = await run(() => (editing ? api.patch<Asset>(`/api/assets/${asset!.id}`, form) : api.post<Asset>("/api/assets", form)));
    if (saved) onSaved(saved, !editing);
  }

  async function remove() {
    if (!asset) return;
    const yes = await confirm({ title: `${asset.assetNo} 를 지울까요?`, message: `"${asset.name}" 재물을 지웁니다. 되돌릴 수 없습니다.`, confirmLabel: "지우기", tone: "danger" });
    if (!yes) return;
    const done = await run(() => api.delete(`/api/assets/${asset.id}`));
    if (done) onDeleted(asset);
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      icon={<Monitor size={20} />}
      title={editing ? "재물 수정" : "재물 등록"}
      size="md"
      footer={
        <>
          {editing && (
            <Button variant="ghost" icon={<Trash2 size={15} />} onClick={remove} disabled={pending} className="memo-dialog__delete">
              지우기
            </Button>
          )}
          <Button variant="ghost" onClick={onClose}>
            취소
          </Button>
          <Button variant="primary" type="submit" form="asset-form" loading={pending}>
            {editing ? "수정" : "등록"}
          </Button>
        </>
      }
    >
      <form id="asset-form" className="form-grid" onSubmit={submit}>
        <TextField label="관리번호" required value={form.assetNo} onChange={set("assetNo")} error={fieldErrors.assetNo} maxLength={20} placeholder="예) DV66" className="mono" data-autofocus />
        <TextField label="품명" required value={form.name} onChange={set("name")} error={fieldErrors.name} maxLength={100} placeholder="예) PC" />
        <TextField label="용도" value={form.purpose} onChange={set("purpose")} error={fieldErrors.purpose} maxLength={100} placeholder="예) 사무용" list="asset-purposes" />
        <datalist id="asset-purposes">
          {["사무용", "개발용", "시험용", "생산용", "예비"].map((v) => (
            <option key={v} value={v} />
          ))}
        </datalist>
        <SelectField
          label="관리자"
          value={form.managerEmpNo}
          onChange={set("managerEmpNo")}
          options={managerOptions}
          error={fieldErrors.managerEmpNo}
          hint={users.loading && !users.data ? "사용자 목록을 불러오는 중…" : undefined}
        />
        <TextField label="시리얼 (MAC)" value={form.serial} onChange={set("serial")} error={fieldErrors.serial} maxLength={100} placeholder="예) 00:1A:2B:3C:4D:5E" />
        <TextAreaField
          label="세부규격"
          className="span-2"
          rows={10}
          value={form.spec}
          onChange={set("spec")}
          error={fieldErrors.spec}
          maxLength={3000}
          placeholder={"한 줄에 하나씩\n예) CPU: Intel i7-13700\n메모리: 32GB\nSSD: 1TB"}
        />
      </form>
    </Dialog>
  );
}
