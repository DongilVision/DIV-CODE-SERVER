"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Building2, FolderKanban, LayoutDashboard, LogOut, Network, Settings, Tags, Users, X } from "lucide-react";
import { BrandLogo } from "./BrandLogo";
import { useResource } from "@/lib/use-resource";
import type { SessionUser } from "@/domain/types";
import { logoutAndGo } from "@/features/auth/MeView";

const NAV = [
  { href: "/", label: "대시보드", icon: LayoutDashboard },
  { href: "/customers", label: "고객사", icon: Building2 },
  { href: "/projects", label: "프로젝트", icon: FolderKanban },
  { href: "/derived-codes", label: "파생 코드", icon: Tags },
];

const isActive = (path: string, href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`));

export function Sidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  const path = usePathname();
  const { data: me } = useResource<SessionUser>("/api/auth/me");
  return (
    <>
      <div className={`sidebar-scrim${open ? " is-open" : ""}`} onClick={onClose} aria-hidden />
      <aside className={`sidebar${open ? " is-open" : ""}`} aria-label="주 메뉴">
        <div className="sidebar__brand">
          <Link href="/" className="sidebar__logo" onClick={onClose}>
            <BrandLogo variant="mark" height={26} />
            <span className="sidebar__product">
              <b>코드서버</b>
              <small>Code Server</small>
            </span>
          </Link>
          <button className="sidebar__close" onClick={onClose} aria-label="메뉴 닫기">
            <X size={18} />
          </button>
        </div>

        <nav className="sidebar__nav">
          <p className="sidebar__section">마스터 데이터</p>
          {NAV.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} className={`nav-item${isActive(path, href) ? " is-active" : ""}`} onClick={onClose}>
              <Icon size={18} strokeWidth={1.9} />
              <span>{label}</span>
            </Link>
          ))}
          <p className="sidebar__section">계정</p>
          <Link href="/users" className={`nav-item${isActive(path, "/users") ? " is-active" : ""}`} onClick={onClose}>
            <Users size={18} strokeWidth={1.9} />
            <span>사용자</span>
          </Link>
          <Link href="/departments" className={`nav-item${isActive(path, "/departments") ? " is-active" : ""}`} onClick={onClose}>
            <Network size={18} strokeWidth={1.9} />
            <span>조직</span>
          </Link>
          <p className="sidebar__section">시스템</p>
          <Link href="/settings" className={`nav-item${isActive(path, "/settings") ? " is-active" : ""}`} onClick={onClose}>
            <Settings size={18} strokeWidth={1.9} />
            <span>설정</span>
          </Link>
        </nav>

        {me && (
          <div className="sidebar__user">
            <span className="sidebar__user-name" title={`사번 ${me.empNo}`}>
              <b>{me.name}</b>
              <small className="mono">{me.empNo}</small>
            </span>
            <button className="sidebar__logout" onClick={() => logoutAndGo()} aria-label="로그아웃" title="로그아웃">
              <LogOut size={16} />
            </button>
          </div>
        )}
        <div className="sidebar__foot">
          <span className="brand-dots" aria-hidden>
            <i style={{ background: "var(--brand-red)" }} />
            <i style={{ background: "var(--brand-green)" }} />
            <i style={{ background: "var(--brand-sky)" }} />
          </span>
          <span>DONG IL VISION</span>
        </div>
      </aside>
    </>
  );
}
