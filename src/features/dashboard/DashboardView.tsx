"use client";

import Link from "next/link";
import { ArrowRight, Building2, ExternalLink, FolderKanban, GitCommitHorizontal, History, Plus, Share2, Tags } from "lucide-react";
import type { ReactNode } from "react";
import { PageHeader } from "@/components/layout/PageHeader";
import { useResource } from "@/lib/use-resource";
import { formatRelative } from "@/lib/format";
import type { ChangeEvent, DashboardSummary, SystemReplica } from "@/domain/types";
import { ErrorState } from "../shared/ErrorState";

const ENTITY_LABEL: Record<string, string> = { CUSTOMER: "고객사", PROJECT: "프로젝트", DERIVED_CODE: "파생 코드", USER: "사용자", DEPARTMENT: "조직", URL_REWRITE: "URL 대치" };
const ACTION_LABEL: Record<ChangeEvent["action"], string> = { CREATE: "등록", UPDATE: "수정", STATUS: "상태 변경", DELETE: "삭제" };

export function DashboardView() {
  const { data, error, reload } = useResource<DashboardSummary>("/api/dashboard");

  return (
    <div className="page">
      <PageHeader title="대시보드" description="코드서버가 발급한 마스터 데이터와 배포 버전을 한눈에 봅니다." />

      {error ? (
        <ErrorState message={error.message} onRetry={reload} />
      ) : (
        <>
          <section className="card">
            <header className="card__head">
              <h2>
                <Share2 size={17} /> 연동 시스템
              </h2>
              <span className="muted">누르면 그 시스템으로 이동합니다. 코드서버에 로그인돼 있으면 암호 없이 들어갑니다.</span>
            </header>
            {/* 윗줄: SSO 로 연동된 시스템 (누르면 들어간다) · 아랫줄: 아직 연동 전인 나머지 */}
            {(["linked", "rest"] as const).map((group) => {
              const list = (data?.systems ?? []).filter((s) => s.linked === (group === "linked"));
              if (!list.length) return null;
              return (
                <div key={group} className={`system-group system-group--${group}`}>
                  <div className="system-group__label subtle">
                    {group === "linked" ? `SSO 연동 ${list.length}` : `연동 전 ${list.length}`}
                  </div>
                  <div className="system-grid">
                    {list.map((s) => (
                      <SystemTile key={s.clientId} system={s} latest={data!.dataVersion} />
                    ))}
                  </div>
                </div>
              );
            })}
          </section>

          <section className="stat-grid">
            <StatCard tone="version" icon={<GitCommitHorizontal size={18} />} label="데이터 버전" value={data ? `v${data.dataVersion}` : null} sub="자식 시스템 복제 기준" />
            <StatCard tone="navy" icon={<Building2 size={18} />} label="고객사" value={data?.customers.total} sub={data && `활성 ${data.customers.active}`} href="/customers" />
            <StatCard tone="sky" icon={<FolderKanban size={18} />} label="프로젝트" value={data?.projects.total} sub={data && `진행 ${data.projects.active} · 계획 ${data.projects.planned}`} href="/projects" />
            <StatCard tone="green" icon={<Tags size={18} />} label="파생 코드" value={data?.derivedCodes} sub="PYYSSS-TT" href="/derived-codes" />
          </section>

          <div className="dash-grid">
            <section className="card">
              <header className="card__head">
                <h2>
                  <History size={17} /> 최근 변경
                </h2>
                <span className="muted">버전순</span>
              </header>
              {!data ? (
                <div className="timeline">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <div key={i} className="timeline__item"><span className="skeleton" /></div>
                  ))}
                </div>
              ) : data.recentChanges.length === 0 ? (
                <p className="muted card__empty">아직 변경 이력이 없습니다. 고객사를 등록해 보세요.</p>
              ) : (
                <ol className="timeline">
                  {data.recentChanges.map((c) => (
                    <li key={c.version} className="timeline__item">
                      <span className={`timeline__dot timeline__dot--${c.action.toLowerCase()}`} aria-hidden />
                      <div className="timeline__body">
                        <p>
                          <span className="mono timeline__code">{c.entityCode}</span> {ENTITY_LABEL[c.entityType] ?? c.entityType} {ACTION_LABEL[c.action]}
                        </p>
                        <p className="subtle timeline__meta">
                          <span className="mono">v{c.version}</span> · {formatRelative(c.createdAt)}
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </section>

            <section className="card">
              <header className="card__head">
                <h2>코드 규칙</h2>
              </header>
              <dl className="rule-list">
                <Rule label="고객사" format="C + 5자리" example="C00123" />
                <Rule label="프로젝트" format="P + 연도 2자리 + 3자리" example="P26042" />
                <Rule label="파생 코드" format="프로젝트 코드 - 대문자 2자리" example="P26042-AB" />
              </dl>
              <p className="muted rule-note">코드에는 의미를 담지 않으며, 종료해도 지우거나 재사용하지 않습니다.</p>
              <div className="quick-actions">
                <Link href="/customers" className="quick-action">
                  <Plus size={15} /> 고객사 등록 <ArrowRight size={14} className="quick-action__arrow" />
                </Link>
                <Link href="/projects" className="quick-action">
                  <Plus size={15} /> 프로젝트 등록 <ArrowRight size={14} className="quick-action__arrow" />
                </Link>
              </div>
            </section>
          </div>

        </>
      )}
    </div>
  );
}

function StatCard({ icon, label, value, sub, href, tone }: { icon: ReactNode; label: string; value: ReactNode; sub?: ReactNode; href?: string; tone: string }) {
  const body = (
    <>
      <span className={`stat__icon stat__icon--${tone}`}>{icon}</span>
      <span className="stat__label">{label}</span>
      <span className="stat__value num">{value ?? <span className="skeleton skeleton--num" />}</span>
      <span className="stat__sub">{sub}</span>
    </>
  );
  return href ? (
    <Link href={href} className="card stat stat--link">
      {body}
    </Link>
  ) : (
    <div className="card stat">{body}</div>
  );
}

function Rule({ label, format, example }: { label: string; format: string; example: string }) {
  return (
    <div className="rule">
      <dt>{label}</dt>
      <dd>
        <span>{format}</span>
        <span className="mono rule__example">{example}</span>
      </dd>
    </div>
  );
}

function SystemTile({ system, latest }: { system: SystemReplica; latest: number }) {
  const v = system.appliedVersion;
  const state = v === null ? "never" : v >= latest ? "synced" : "behind";
  const text = state === "never" ? "아직 보고 없음" : state === "synced" ? "최신" : `${latest - v!}개 버전 뒤처짐`;
  const body = (
    <>
      <div className="system-tile__head">
        <b>
          {system.name}
          {system.homeUrl && system.status === "ACTIVE" && <ExternalLink size={13} className="system-tile__go" aria-hidden />}
        </b>
        <span className="mono subtle">{system.clientId}</span>
      </div>
      <div className="system-tile__state">
        <span className="system-tile__dot" aria-hidden />
        {text}
      </div>
      <div className="system-tile__meta subtle">
        적용 <span className="mono">{v === null ? "-" : `v${v}`}</span>
        {system.reportedAt && <> · {formatRelative(system.reportedAt)}</>}
      </div>
    </>
  );
  const cls = `system-tile system-tile--${state}`;
  if (system.status !== "ACTIVE" || !system.homeUrl) {
    return (
      <div className={`${cls} system-tile--off`} title={system.status !== "ACTIVE" ? "중단된 시스템" : "돌아갈 주소가 등록되지 않아 이동할 수 없습니다 (설정 › 연동 시스템)"}>
        {body}
      </div>
    );
  }
  return (
    <a href={system.homeUrl} className={`${cls} system-tile--link`} title={`${system.name} 열기 (${system.homeUrl})`}>
      {body}
    </a>
  );
}
