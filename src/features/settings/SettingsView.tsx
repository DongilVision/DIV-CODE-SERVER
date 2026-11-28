"use client";

import { Check, Moon, Sun } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { useTheme } from "@/components/theme/ThemeProvider";
import { useFeedback } from "@/components/feedback/FeedbackProvider";
import { THEMES, type ThemeDef } from "@/components/theme/themes";
import { UrlRewriteSection } from "./UrlRewriteSection";
import { SsoSection } from "./SsoSection";

export function SettingsView() {
  const { theme, setTheme } = useTheme();
  const { toast } = useFeedback();

  const choose = (t: ThemeDef) => {
    setTheme(t.id);
    toast("success", `${t.name} 테마 적용됨`);
  };

  return (
    <div className="page">
      <PageHeader title="설정" description="테마는 이 브라우저에 저장되고, URL 대치 규칙은 코드서버에 저장되어 연동 시스템에도 배포됩니다." />

      <section className="card settings-section">
        <header className="card__head">
          <h2>테마</h2>
          <span className="muted">라이트 3종 · 다크 3종, 포인트 색은 동일비전 로고에서 가져왔습니다.</span>
        </header>
        {(["light", "dark"] as const).map((mode) => (
          <div key={mode} className="theme-group">
            <p className="theme-group__title">
              {mode === "light" ? <Sun size={15} /> : <Moon size={15} />}
              {mode === "light" ? "라이트" : "다크"}
            </p>
            <div className="theme-grid" role="radiogroup" aria-label={`${mode === "light" ? "라이트" : "다크"} 테마`}>
              {THEMES.filter((t) => t.mode === mode).map((t) => (
                <ThemeCard key={t.id} theme={t} selected={theme.id === t.id} onSelect={() => choose(t)} />
              ))}
            </div>
          </div>
        ))}
      </section>

      <SsoSection />

      <UrlRewriteSection />
    </div>
  );
}

function ThemeCard({ theme, selected, onSelect }: { theme: ThemeDef; selected: boolean; onSelect: () => void }) {
  const [bg, surface, accent, text] = theme.swatch;
  return (
    <button role="radio" aria-checked={selected} className={`theme-card${selected ? " is-selected" : ""}`} onClick={onSelect}>
      <span className="theme-card__preview" style={{ background: bg }} aria-hidden>
        <span className="tp-side" style={{ background: surface }}>
          <i style={{ background: accent }} />
          <i style={{ background: text, opacity: 0.18 }} />
          <i style={{ background: text, opacity: 0.18 }} />
        </span>
        <span className="tp-main">
          <span className="tp-card" style={{ background: surface }}>
            <i style={{ background: text, opacity: 0.75, width: "45%" }} />
            <i style={{ background: text, opacity: 0.2, width: "80%" }} />
            <i style={{ background: text, opacity: 0.2, width: "65%" }} />
            <b style={{ background: accent }} />
          </span>
        </span>
      </span>
      <span className="theme-card__meta">
        <span className="theme-card__name">
          {theme.name}
          {selected && (
            <span className="theme-card__check">
              <Check size={13} strokeWidth={3} />
            </span>
          )}
        </span>
        <span className="theme-card__desc">{theme.description}</span>
      </span>
    </button>
  );
}
