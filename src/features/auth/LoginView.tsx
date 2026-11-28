"use client";

import { useState, type FormEvent } from "react";
import { Eye, EyeOff, KeyRound, LogIn, UserRound } from "lucide-react";
import { Button } from "@/components/form/Button";
import { TextField } from "@/components/form/Field";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { useFeedback } from "@/components/feedback/FeedbackProvider";

/**
 * 통합 로그인 화면(디자인). 실제 인증(OIDC 인가 엔드포인트, 세션)은 다음 단계에서 연결한다.
 */
export function LoginView() {
  const [empNo, setEmpNo] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const { toast } = useFeedback();

  const submit = (e: FormEvent) => {
    e.preventDefault();
    toast("info", "로그인 연동은 다음 단계에서 연결됩니다", "OIDC 인증 서버 구현 후 이 화면이 통합 로그인 창이 됩니다.");
  };

  return (
    <div className="login">
      <section className="login__brand" aria-hidden>
        <div className="login__brand-inner">
          <span className="login__logo-plate">
            <BrandLogo height={64} />
          </span>
          <h1>
            하나의 계정으로
            <br />
            모든 사내 시스템에.
          </h1>
          <p>코드서버는 동일비전 사내 시스템의 로그인과 고객사·프로젝트 코드를 한곳에서 관리합니다.</p>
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
          <p className="muted">사번과 통합 비밀번호를 입력하세요.</p>
          <TextField label="사번" value={empNo} onChange={(e) => setEmpNo(e.target.value)} placeholder="E10234" autoComplete="username" required leading={<UserRound size={16} />} />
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
          <Button variant="primary" type="submit" className="login__submit" icon={<LogIn size={16} />}>
            로그인
          </Button>
          <p className="login__foot subtle">비밀번호 변경·계정 문의는 IT 담당자에게 요청하세요.</p>
        </form>
      </section>
    </div>
  );
}
