"use client";

import { useEffect, useState, type FormEvent } from "react";
import { AtSign, Phone, UserRound } from "lucide-react";
import { GithubIcon } from "@/components/data/GithubIcon";
import { Dialog } from "@/components/overlay/Dialog";
import { Button } from "@/components/form/Button";
import { SelectField, TextField } from "@/components/form/Field";
import { SegmentedControl } from "@/components/form/SegmentedControl";
import { api } from "@/lib/api-client";
import type { Department, User, UserStatus } from "@/domain/types";
import { useApiAction } from "../useApiAction";

interface Props {
  open: boolean;
  user?: User | null;
  departments: Department[];
  onClose: () => void;
  onSaved: (user: User, created: boolean) => void;
}

const EMPTY = { empNo: "", name: "", email: "", phone: "", slackId: "", gitId: "", deptCode: "", status: "ACTIVE" as UserStatus };

/** 010-1234-5678 형태로 입력 중 자동 정리 */
function formatPhone(raw: string) {
  const d = raw.replace(/[^\d]/g, "").slice(0, 11);
  if (d.startsWith("02")) return d.replace(/^(\d{2})(\d{0,4})(\d{0,4}).*/, (_, a, b, c) => [a, b, c].filter(Boolean).join("-"));
  return d.replace(/^(\d{3})(\d{0,4})(\d{0,4}).*/, (_, a, b, c) => [a, b, c].filter(Boolean).join("-"));
}

export function UserDialog({ open, user, departments, onClose, onSaved }: Props) {
  const [form, setForm] = useState(EMPTY);
  const { run, pending, fieldErrors } = useApiAction();
  const editing = !!user;

  useEffect(() => {
    if (!open) return;
    setForm(
      user
        ? {
            empNo: user.empNo,
            name: user.name,
            email: user.email ?? "",
            phone: user.phone ?? "",
            slackId: user.slackId ?? "",
            gitId: user.gitId ?? "",
            deptCode: user.deptCode ?? "",
            status: user.status,
          }
        : EMPTY,
    );
  }, [open, user]);

  const set = (k: keyof typeof EMPTY) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    const { empNo, status, ...rest } = form;
    const saved = await run(() =>
      editing ? api.patch<User>(`/api/users/${user!.empNo}`, { ...rest, status }) : api.post<User>("/api/users", { empNo, ...rest }),
    );
    if (saved) onSaved(saved, !editing);
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="lg"
      icon={<UserRound size={20} />}
      title={editing ? "사용자 수정" : "사용자 등록"}
      description={
        editing ? (
          <>
            사번 <b className="mono">{user!.empNo}</b> 은 모든 시스템의 사용자 키라서 바뀌지 않습니다.
          </>
        ) : (
          "Git ID와 조직을 입력하면 저장할 때 그 조직의 GitHub 팀에 자동으로 등록됩니다."
        )
      }
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            취소
          </Button>
          <Button variant="primary" type="submit" form="user-form" loading={pending}>
            {editing ? "수정" : "등록"}
          </Button>
        </>
      }
    >
      <form id="user-form" className="form-grid" onSubmit={submit}>
        <TextField label="사번" required disabled={editing} value={form.empNo} onChange={(e) => setForm((f) => ({ ...f, empNo: e.target.value.toUpperCase() }))} error={fieldErrors.empNo} maxLength={20} placeholder="E10234" className="mono-input" />
        <TextField label="이름" required value={form.name} onChange={set("name")} error={fieldErrors.name} maxLength={100} placeholder="홍길동" />
        <TextField label="이메일" type="email" value={form.email} onChange={set("email")} error={fieldErrors.email} maxLength={200} placeholder="name@dongilvision.com" leading={<AtSign size={15} />} autoComplete="off" />
        <TextField label="전화번호" type="tel" inputMode="tel" value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: formatPhone(e.target.value) }))} error={fieldErrors.phone} placeholder="010-1234-5678" leading={<Phone size={15} />} />
        <TextField
          label="Slack ID"
          value={form.slackId}
          onChange={(e) => setForm((f) => ({ ...f, slackId: e.target.value.toUpperCase() }))}
          error={fieldErrors.slackId}
          maxLength={21}
          placeholder="U04ABCDEF"
          hint="Slack 프로필 › 더보기 › 멤버 ID 복사"
          leading={<SlackMark />}
          className="mono-input mono-input--loose"
        />
        <TextField label="Git ID" value={form.gitId} onChange={set("gitId")} error={fieldErrors.gitId} maxLength={39} placeholder="github-username" hint="GitHub 사용자명" leading={<GithubIcon size={15} />} />
        <SelectField
          label="조직"
          value={form.deptCode}
          onChange={set("deptCode")}
          error={fieldErrors.deptCode}
          hint={teamHint(departments, form.deptCode, form.gitId)}
          options={[
            { value: "", label: "소속 없음" },
            ...departments
              .filter((d) => d.status === "ACTIVE" || d.code === form.deptCode)
              .map((d) => ({ value: d.code, label: `${d.name} (${d.code})` })),
          ]}
        />
        {editing && (
          <div className="field">
            <span className="field__label">상태</span>
            <SegmentedControl
              ariaLabel="사용자 상태"
              value={form.status}
              onChange={(status) => setForm((f) => ({ ...f, status }))}
              options={[
                { value: "ACTIVE", label: "재직" },
                { value: "DISABLED", label: "중단" },
              ]}
            />
          </div>
        )}
      </form>
    </Dialog>
  );
}

function teamHint(departments: Department[], deptCode: string, gitId: string) {
  const dept = departments.find((d) => d.code === deptCode);
  if (!dept) return "조직을 고르면 그 조직의 GitHub 팀에 등록됩니다";
  if (!dept.gitTeamSlug) return "이 조직에는 GitHub 팀이 지정되지 않았습니다";
  return gitId ? `저장하면 GitHub 팀 ${dept.gitTeamSlug} 에 등록됩니다` : `GitHub 팀: ${dept.gitTeamSlug}`;
}

/** Slack 은 lucide 에 브랜드 아이콘이 없어 간단한 # 기호로 표시 */
function SlackMark() {
  return <span className="slack-mark" aria-hidden>#</span>;
}
