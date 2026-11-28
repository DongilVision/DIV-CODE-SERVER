"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { X } from "lucide-react";
import { NavIcon, type NavIconName } from "@/components/icons/NavIcons";
import { BrandLogo } from "./BrandLogo";

interface NavLink {
  href: string;
  label: string;
  icon: NavIconName;
}

const NAV_GROUPS: { title: string; items: NavLink[] }[] = [
  {
    title: "마스터 데이터",
    items: [
      { href: "/", label: "대시보드", icon: "dashboard" },
      { href: "/customers", label: "고객사", icon: "customers" },
      { href: "/projects", label: "프로젝트", icon: "projects" },
      { href: "/derived-codes", label: "파생 코드", icon: "derived" },
    ],
  },
  {
    title: "계정",
    items: [
      { href: "/users", label: "사용자", icon: "users" },
      { href: "/departments", label: "조직", icon: "departments" },
    ],
  },
  { title: "시스템", items: [{ href: "/settings", label: "설정", icon: "settings" }] },
];

const isActive = (path: string, href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`));

export function Sidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  const path = usePathname();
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
          {NAV_GROUPS.map((group) => (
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
