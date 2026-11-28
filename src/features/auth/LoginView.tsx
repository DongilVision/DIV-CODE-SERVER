"use client";

import { useState, type FormEvent } from "react";
import type { SessionUser } from "@/domain/types";
import { api } from "@/lib/api-client";
import { safeNext } from "@/domain/next-target";
import { Eye, EyeOff, KeyRound, LogIn, Mail } from "lucide-react";
import { Button } from "@/components/form/Button";
import { TextField } from "@/components/form/Field";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { useFeedback } from "@/components/feedback/FeedbackProvider";

/** 로그인한 뒤 갈 곳: 코드서버 안의 주소만 (//다른사이트 로 보내지 않게). SSO 로 왔으면 /sso/authorize 로 돌아간다 */
function nextTarget(user: SessionUser): string {
  return safeNext(new URLSearchParams(window.location.search).get("next")) ?? (user.isAdmin ? "/" : "/me");
}

/**
 * 통합 로그인 화면 (docs/심플SSO설계.txt 5-1). 다른 시스템이 SSO 로 보낸 사람도 여기서 로그인한다.
 */
export function LoginView() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const { toast } = useFeedback();

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setPending(true);
    setError("");
    try {
      const user = await api.post<SessionUser>("/api/auth/login", { email, password });
      // 전체 이동: /sso/authorize 같은 서버 주소도 다시 거치게
      window.location.assign(nextTarget(user));
    } catch (err) {
      const msg = err instanceof Error ? err.message : "로그인하지 못했습니다.";
      setError(msg);
      toast("error", "로그인하지 못했습니다", msg);
      setPending(false);
    }
  };

  return (
    <div className="login">
      <section className="login__brand" aria-hidden>
        <div className="login__brand-inner">
          <span className="login__logo-plate">
            <BrandLogo height={64} />
          </span>
          <h1>로그인시스템</h1>
          <p>동일비전 사내 시스템의 로그인과 고객사·프로젝트 코드를 한곳에서 관리합니다.</p>
          <span className="login__dots">
            <i style={{ background: "var(--brand-red)" }} />
            <i style={{ background: "var(--brand-green)" }} />
            <i style={{ background: "var(--brand-sky)" }} />
          </span>
        </div>
      </section>

      <section className="login__panel">
        <form className="login__form" onSubmit={submit}>
          <div className="login__mobile-logo">
            <BrandLogo height={40} />
          </div>
          <h2>로그인</h2>
          <p className="muted">회사 이메일과 통합 비밀번호를 입력하세요.</p>
          {error && (
            <p className="login__error" role="alert">
              {error}
            </p>
          )}
          <TextField label="이메일" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@dongilvision.co.kr" autoComplete="username" required leading={<Mail size={16} />} />
          <TextField
            label="비밀번호"
            type={show ? "text" : "password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            required
            leading={<KeyRound size={16} />}
            trailing={
              <button type="button" className="input__btn" onClick={() => setShow((v) => !v)} aria-label={show ? "비밀번호 숨기기" : "비밀번호 보기"}>
                {show ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            }
          />
          <Button variant="primary" type="submit" className="login__submit" icon={<LogIn size={16} />} loading={pending}>
            로그인
          </Button>
          <p className="login__foot subtle">한 번 로그인하면 빌드서버 등 연동 시스템에도 그대로 들어갑니다. 비밀번호 초기화·계정 문의는 IT 담당자에게 요청하세요.</p>
        </form>
      </section>
    </div>
  );
}
