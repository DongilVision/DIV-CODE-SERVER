"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Building2 } from "lucide-react";
import { Dialog } from "@/components/overlay/Dialog";
import { Button } from "@/components/form/Button";
import { TextField, TextAreaField } from "@/components/form/Field";
import { SegmentedControl } from "@/components/form/SegmentedControl";
import { api } from "@/lib/api-client";
import type { Customer, CustomerStatus } from "@/domain/types";
import { useApiAction } from "../useApiAction";

interface Props {
  open: boolean;
  customer?: Customer | null; // 있으면 수정, 없으면 등록
  onClose: () => void;
  onSaved: (customer: Customer, created: boolean) => void;
}

const EMPTY = { name: "", bizNo: "", salesOwner: "", memo: "", status: "ACTIVE" as CustomerStatus };

export function CustomerDialog({ open, customer, onClose, onSaved }: Props) {
  const [form, setForm] = useState(EMPTY);
  const { run, pending, fieldErrors } = useApiAction();
  const editing = !!customer;

  useEffect(() => {
    if (!open) return;
    setForm(
      customer
        ? { name: customer.name, bizNo: customer.bizNo ?? "", salesOwner: customer.salesOwner ?? "", memo: customer.memo ?? "", status: customer.status }
        : EMPTY,
    );
  }, [open, customer]);

  const set = (k: keyof typeof EMPTY) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    const body = { name: form.name, bizNo: form.bizNo, salesOwner: form.salesOwner, memo: form.memo };
    const saved = await run(() =>
      editing
        ? api.patch<Customer>(`/api/customers/${customer!.code}`, { ...body, status: form.status })
        : api.post<Customer>("/api/customers", body),
    );
    if (saved) onSaved(saved, !editing);
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      icon={<Building2 size={20} />}
      title={editing ? "고객사 수정" : "고객사 등록"}
      description={editing ? <>코드 <b className="mono">{customer!.code}</b> 는 바뀌지 않습니다.</> : "저장하면 고객사 코드(C + 5자리)가 자동으로 발급됩니다."}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            취소
          </Button>
          <Button variant="primary" type="submit" form="customer-form" loading={pending}>
            {editing ? "수정" : "등록하고 코드 발급"}
          </Button>
        </>
      }
    >
      <form id="customer-form" className="form-grid" onSubmit={submit}>
        <TextField label="고객사명" required value={form.name} onChange={set("name")} error={fieldErrors.name} maxLength={200} placeholder="예) 동일비전" className="span-2" />
        <TextField label="사업자등록번호" value={form.bizNo} onChange={set("bizNo")} error={fieldErrors.bizNo} maxLength={20} placeholder="000-00-00000" inputMode="numeric" />
        <TextField label="담당 영업 (사번)" value={form.salesOwner} onChange={set("salesOwner")} error={fieldErrors.salesOwner} maxLength={20} placeholder="E10234" />
        {editing && (
          <div className="field span-2">
            <span className="field__label">상태</span>
            <SegmentedControl
              ariaLabel="고객사 상태"
              value={form.status}
              onChange={(status) => setForm((f) => ({ ...f, status }))}
              options={[
                { value: "ACTIVE", label: "활성" },
                { value: "CLOSED", label: "종료" },
              ]}
            />
          </div>
        )}
        <TextAreaField label="메모" value={form.memo} onChange={set("memo")} error={fieldErrors.memo} maxLength={2000} rows={4} placeholder="계약 형태, 특이사항 등" className="span-2" />
      </form>
    </Dialog>
  );
}
