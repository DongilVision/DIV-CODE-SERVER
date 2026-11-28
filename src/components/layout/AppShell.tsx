"use client";

import { useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";
import { Sidebar } from "./Sidebar";
import { BrandLogo } from "./BrandLogo";

/** 좌측 메뉴 + 본문. 로그인 화면처럼 메뉴가 없는 경로는 본문만 그린다 */
export function AppShell({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  if (path === "/login" || path === "/me") return <>{children}</>;

  return (
    <div className="shell">
      <Sidebar open={open} onClose={() => setOpen(false)} />
      <div className="shell__main">
        <header className="mobile-bar">
          <button className="mobile-bar__menu" onClick={() => setOpen(true)} aria-label="메뉴 열기">
            <Menu size={20} />
          </button>
          <BrandLogo variant="mark" height={20} />
          <b>코드서버</b>
        </header>
        <main className="content">{children}</main>
      </div>
    </div>
  );
}
