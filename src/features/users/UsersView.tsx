"use client";

import { useMemo, useState } from "react";
import { Copy, KeyRound, Pencil, Plus, Power, RefreshCw, RotateCcw, ShieldCheck, ShieldOff, Users } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/form/Button";
import { DataTable, type Column } from "@/components/data/DataTable";
import { GithubIcon } from "@/components/data/GithubIcon";
import { StatusBadge } from "@/components/data/StatusBadge";
import { useFeedback } from "@/components/feedback/FeedbackProvider";
import { useConfirm } from "@/components/overlay/ConfirmProvider";
import { api } from "@/lib/api-client";
import { copyText } from "@/lib/clipboard";
import { useResource } from "@/lib/use-resource";
import { GIT_TEAM_STATUS_LABEL, USER_ROLE_LABEL, USER_STATUS_LABEL, type Department, type GitTeamStatus, type User, type UserRole, type UserStatus } from "@/domain/types";
import { UserDialog } from "./UserDialog";
import { ErrorState } from "../shared/ErrorState";

const GIT_TONE: Record<GitTeamStatus, string> = {
  NONE: "neutral",
  PENDING: "warning",
  ACTIVE: "success",
  FAILED: "danger",
  SKIPPED: "neutral",
  REMOVED: "neutral",
};

export function UsersView() {
  const { data, loading, error, reload } = useResource<User[]>("/api/users");
  const departments = useResource<Department[]>("/api/departments");
  const [dialog, setDialog] = useState<{ open: boolean; user: User | null }>({ open: false, user: null });
  const { toast, snackbar } = useFeedback();
  const confirm = useConfirm();

  const copy = async (label: string, v: string | null) => {
    if (!v) return;
    if (await copyText(v)) toast("success", `${label} 복사됨`, v);
    else toast("error", "복사하지 못했습니다");
  };

  const columns = useMemo<Column<User>[]>(
    () => [
      { key: "empNo", header: "사번", width: "110px", value: (r) => r.empNo, render: (r) => <span className="mono cell-strong">{r.empNo}</span>, filter: "text" },
      { key: "name", header: "이름", width: "120px", value: (r) => r.name, render: (r) => <b className="cell-strong">{r.name}</b>, filter: "text" },
      { key: "dept", header: "조직", width: "120px", value: (r) => r.deptName ?? r.deptCode, filter: "select", groupable: true, label: (v) => (v ? String(v) : "소속 없음") },
      { key: "email", header: "이메일", value: (r) => r.email, render: (r) => <span className="muted">{r.email}</span> },
      { key: "phone", header: "전화번호", width: "140px", value: (r) => r.phone, render: (r) => <span className="num muted">{r.phone}</span> },
      { key: "slackId", header: "Slack ID", width: "130px", value: (r) => r.slackId, render: (r) => r.slackId && <span className="mono id-tag">{r.slackId}</span> },
      {
        key: "gitId",
        header: "Git ID",
        width: "190px",
        value: (r) => r.gitId,
        render: (r) =>
          r.gitId && (
            <span className="git-cell" title={r.gitTeamMessage ?? undefined}>
              <GithubIcon size={14} />
              <span className="mono">{r.gitId}</span>
              <span className={`git-dot git-dot--${GIT_TONE[r.gitTeamStatus]}`} aria-label={GIT_TEAM_STATUS_LABEL[r.gitTeamStatus]} />
            </span>
          ),
      },
      {
        key: "gitTeam",
        header: "GitHub 팀",
        width: "170px",
        value: (r) => (r.gitId ? r.gitTeamStatus : null),
        label: (v) => (v ? GIT_TEAM_STATUS_LABEL[v as GitTeamStatus] : "Git ID 없음"),
        render: (r) =>
          r.gitId && (
            <span className={`badge badge--${GIT_TONE[r.gitTeamStatus]}`} title={r.gitTeamMessage ?? undefined}>
              {GIT_TEAM_STATUS_LABEL[r.gitTeamStatus]}
              {r.gitTeamSlug && r.gitTeamStatus !== "REMOVED" && <span className="badge__extra mono">{r.gitTeamSlug}</span>}
            </span>
          ),
        filter: "select",
        groupable: true,
      },
      {
        key: "role",
        header: "권한",
        width: "90px",
        value: (r) => r.role,
        label: (v) => USER_ROLE_LABEL[v as UserRole] ?? String(v),
        render: (r) => (r.role === "ADMIN" ? <span className="badge badge--accent">관리자</span> : <span className="subtle">일반</span>),
        filter: "select",
        groupable: true,
      },
      {
        key: "status",
        header: "상태",
        width: "90px",
        value: (r) => r.status,
        label: (v) => USER_STATUS_LABEL[v as UserStatus] ?? String(v),
        render: (r) => <StatusBadge status={r.status} label={USER_STATUS_LABEL[r.status]} />,
        filter: "select",
        groupable: true,
      },
    ],
    [],
  );

  async function setStatus(u: User, status: UserStatus) {
    if (status === "DISABLED") {
      const ok = await confirm({
        title: `${u.name}(${u.empNo}) 계정을 중단할까요?`,
        message: "모든 연동 시스템에 다음 배포 때 비활성으로 반영되고, Git ID가 있으면 GitHub 팀에서 제외됩니다.",
        confirmLabel: "중단",
        tone: "danger",
      });
      if (!ok) return;
    }
    try {
      const saved = await api.patch<User>(`/api/users/${u.empNo}`, { status });
      toast("success", `${u.name} ${USER_STATUS_LABEL[status]} 처리됨`, saved.gitId ? saved.gitTeamMessage ?? undefined : undefined);
      void reload();
    } catch (e) {
      toast("error", "상태를 바꾸지 못했습니다", e instanceof Error ? e.message : undefined);
    }
  }

  async function retryGit(u: User) {
    try {
      const saved = await api.post<User>(`/api/users/${u.empNo}/git-team`, {});
      const tone = saved.gitTeamStatus === "FAILED" ? "error" : saved.gitTeamStatus === "SKIPPED" ? "warning" : "success";
      toast(tone, `GitHub 팀: ${GIT_TEAM_STATUS_LABEL[saved.gitTeamStatus]}`, saved.gitTeamMessage ?? undefined);
      void reload();
    } catch (e) {
      toast("error", "GitHub 팀 등록을 다시 시도하지 못했습니다", e instanceof Error ? e.message : undefined);
    }
  }

  async function setRole(u: User, role: UserRole) {
    if (role === "ADMIN") {
      const ok = await confirm({
        title: `${u.name}(${u.empNo})을(를) 코드서버 관리자로 지정할까요?`,
        message: "사용자 · 고객사 · 프로젝트 · 설정을 모두 고칠 수 있게 됩니다. 다른 시스템의 권한은 바뀌지 않습니다.",
        confirmLabel: "관리자 지정",
      });
      if (!ok) return;
    }
    try {
      await api.patch<User>(`/api/users/${u.empNo}`, { role });
      toast("success", `${u.name} ${USER_ROLE_LABEL[role]} 권한으로 바뀜`);
      void reload();
    } catch (e) {
      toast("error", "권한을 바꾸지 못했습니다", e instanceof Error ? e.message : undefined);
    }
  }

  async function resetPassword(u: User) {
    const ok = await confirm({
      title: `${u.name}(${u.empNo})의 로그인 암호를 초기화할까요?`,
      message: "암호가 1234로 바뀌고, 지금 로그인돼 있는 코드서버 세션도 끝납니다.",
      confirmLabel: "초기화",
      tone: "danger",
    });
    if (!ok) return;
    try {
      await api.post<User>(`/api/users/${u.empNo}/password-reset`, {});
      toast("success", `${u.name} 로그인 암호 초기화됨`, "새 암호: 1234");
    } catch (e) {
      toast("error", "로그인 암호를 초기화하지 못했습니다", e instanceof Error ? e.message : undefined);
    }
  }

  return (
    <div className="page">
      <PageHeader
        title="사용자"
        description="사번이 모든 시스템의 사용자 키입니다. Git ID는 소속 조직에 지정된 GitHub 팀에 자동으로 등록되고, 중단하면 팀에서 제외됩니다."
        actions={
          <Button variant="primary" icon={<Plus size={16} />} onClick={() => setDialog({ open: true, user: null })}>
            사용자 등록
          </Button>
        }
      />

      {error ? (
        <ErrorState message={error.message} onRetry={reload} />
      ) : (
        <DataTable
          rows={data ?? []}
          columns={columns}
          loading={loading && !data}
          rowKey={(r) => r.empNo}
          initialSort={{ key: "empNo", dir: "asc" }}
          searchPlaceholder="사번, 이름, 이메일, Slack·Git ID 검색"
          onRowClick={(r) => setDialog({ open: true, user: r })}
          rowMenuTitle={(r) => `${r.empNo} · ${r.name}`}
          rowMenu={(r) => [
            { label: "수정", icon: <Pencil size={15} />, onSelect: () => setDialog({ open: true, user: r }) },
            { label: "이메일 복사", icon: <Copy size={15} />, disabled: !r.email, onSelect: () => copy("이메일", r.email) },
            { label: "Slack ID 복사", icon: <Copy size={15} />, disabled: !r.slackId, onSelect: () => copy("Slack ID", r.slackId) },
            { label: "GitHub 팀 다시 맞추기", icon: <RefreshCw size={15} />, disabled: !r.gitId, onSelect: () => retryGit(r) },
            { label: "로그인 암호 초기화", icon: <KeyRound size={15} />, onSelect: () => resetPassword(r) },
            r.role === "ADMIN"
              ? { label: "관리자 해제", icon: <ShieldOff size={15} />, onSelect: () => setRole(r, "USER") }
              : { label: "관리자 지정", icon: <ShieldCheck size={15} />, onSelect: () => setRole(r, "ADMIN") },
            "separator",
            r.status === "ACTIVE"
              ? { label: "중단", icon: <Power size={15} />, tone: "danger", onSelect: () => setStatus(r, "DISABLED") }
              : { label: "다시 재직", icon: <RotateCcw size={15} />, onSelect: () => setStatus(r, "ACTIVE") },
          ]}
          empty={
            <div className="empty-state">
              <span className="empty-state__icon"><Users size={22} /></span>
              <p>등록된 사용자가 없습니다.</p>
              <Button variant="primary" size="sm" icon={<Plus size={14} />} onClick={() => setDialog({ open: true, user: null })}>
                사용자 등록
              </Button>
            </div>
          }
        />
      )}

      <UserDialog
        open={dialog.open}
        user={dialog.user}
        departments={departments.data ?? []}
        onClose={() => setDialog({ open: false, user: null })}
        onSaved={(u, created) => {
          setDialog({ open: false, user: null });
          void reload();
          const git = u.gitId ? ` · GitHub 팀 ${GIT_TEAM_STATUS_LABEL[u.gitTeamStatus]}` : "";
          if (created) snackbar(<>사용자 <b className="mono">{u.empNo}</b> {u.name} 등록됨{git}</>);
          else toast(u.gitTeamStatus === "FAILED" ? "warning" : "success", `${u.name} 수정됨`, u.gitId ? u.gitTeamMessage ?? undefined : undefined);
        }}
      />
    </div>
  );
}
