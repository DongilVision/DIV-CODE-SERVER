"use client";

import Link from "next/link";
import { LayoutDashboard, LogOut, ShieldCheck } from "lucide-react";
import { Button } from "@/components/form/Button";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { api } from "@/lib/api-client";
import { useResource } from "@/lib/use-resource";
import type { SessionUser } from "@/domain/types";

export async function logoutAndGo(to = "/login") {
  try {
    await api.post("/api/auth/logout", {});
  } finally {
    window.location.assign(to);
  }
}

/** 관리자가 아닌 사람이 코드서버에 로그인했을 때 보는 화면: 로그인됨 · 로그아웃 (docs/심플SSO설계.txt 5-4) */
export function MeView() {
  const { data: me } = useResource<SessionUser>("/api/auth/me");
  return (
    <div className="login">
      <section className="login__panel" style={{ flex: 1 }}>
        <div className="login__form">
          <BrandLogo height={40} />
          <h2>
            <ShieldCheck size={22} style={{ verticalAlign: "-4px", marginRight: 6 }} />
            로그인됨
          </h2>
          {me && (
            <p>
              <b>{me.name}</b> <span className="mono muted">{me.empNo}</span>
            </p>
          )}
          <p className="muted">이 브라우저에서는 빌드서버 등 연동 시스템에 암호 없이 들어갑니다. 공용 PC 라면 다 쓴 뒤 로그아웃하세요.</p>
          {me?.isAdmin && (
            <Link href="/" className="btn btn--ghost">
              <LayoutDashboard size={16} /> 관리 화면으로
            </Link>
          )}
          <Button variant="primary" icon={<LogOut size={16} />} onClick={() => logoutAndGo()}>
            로그아웃
          </Button>
        </div>
      </section>
    </div>
  );
}
