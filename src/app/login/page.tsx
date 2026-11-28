import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { LoginView } from "@/features/auth/LoginView";
import { getSessionUser, SESSION_COOKIE } from "@/server/auth/session";
import { safeNext } from "@/domain/next-target";

export const metadata: Metadata = { title: "로그인" };
export const dynamic = "force-dynamic";

/** 이미 로그인한 사람은 양식을 보이지 않고 바로 보낸다 (SSO 로 왔으면 next=/sso/authorize… 로 돌아가 토큰을 받는다) */
export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const user = await getSessionUser((await cookies()).get(SESSION_COOKIE)?.value);
  if (user) {
    const { next } = await searchParams;
    redirect(safeNext(Array.isArray(next) ? next[0] : next) ?? (user.isAdmin ? "/" : "/me"));
  }
  return <LoginView />;
}
