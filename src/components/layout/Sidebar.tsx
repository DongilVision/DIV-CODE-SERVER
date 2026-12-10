"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, X } from "lucide-react";
import { NavIcon, type NavIconName } from "@/components/icons/NavIcons";
import { BrandLogo } from "./BrandLogo";
import { useResource } from "@/lib/use-resource";
import type { SessionUser } from "@/domain/types";
import { logoutAndGo } from "@/features/auth/MeView";

interface NavLink {
  href: string;
  label: string;
  icon: NavIconName;
}

const NAV_GROUPS: { title: string; items: NavLink[]; special?: boolean }[] = [
  {
    title: "마스터 데이터",
    items: [
      { href: "/", label: "대시보드", icon: "dashboard" },
      { href: "/customers", label: "고객사", icon: "customers" },
      { href: "/projects", label: "프로젝트", icon: "projects" },
      { href: "/derived-codes", label: "파생 코드", icon: "derived" },
      { href: "/assets", label: "재물관리", icon: "assets" },
    ],
  },
  {
    title: "계정",
    items: [
      { href: "/users", label: "사용자", icon: "users" },
      { href: "/departments", label: "조직", icon: "departments" },
    ],
  },
  // 특수 메뉴: 정해진 사람만 (domain/special.ts, proxy 가 막는다)
  { title: "특수 메뉴", special: true, items: [{ href: "/memos", label: "메모카드", icon: "memos" }] },
  { title: "시스템", items: [{ href: "/settings", label: "설정", icon: "settings" }] },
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
          {NAV_GROUPS.filter((g) => !g.special || me?.special).map((group) => (
            <div key={group.title} className="sidebar__group">
              <p className="sidebar__section">{group.title}</p>
              {group.items.map(({ href, label, icon }) => (
                <Link key={href} href={href} className={`nav-item${isActive(path, href) ? " is-active" : ""}`} onClick={onClose}>
                  <NavIcon name={icon} size={19} />
                  <span>{label}</span>
                </Link>
              ))}
            </div>
          ))}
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
