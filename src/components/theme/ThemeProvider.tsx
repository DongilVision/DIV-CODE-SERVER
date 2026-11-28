"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { DEFAULT_THEME, THEMES, THEME_STORAGE_KEY, type ThemeDef } from "./themes";

interface ThemeContextValue {
  theme: ThemeDef;
  setTheme: (id: string) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

const find = (id: string | undefined) => THEMES.find((t) => t.id === id) ?? THEMES.find((t) => t.id === DEFAULT_THEME)!;

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeDef>(() => find(undefined));

  useEffect(() => {
    // 인라인 스크립트가 이미 적용한 값을 읽어 상태를 맞춘다
    setThemeState(find(document.documentElement.dataset.theme));
  }, []);

  const setTheme = useCallback((id: string) => {
    const next = find(id);
    document.documentElement.dataset.theme = next.id;
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next.id);
    } catch {
      /* 저장소를 쓸 수 없어도 현재 화면에는 적용된다 */
    }
    setThemeState(next);
  }, []);

  return <ThemeContext.Provider value={{ theme, setTheme }}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme 은 ThemeProvider 안에서만 쓸 수 있습니다.");
  return ctx;
}
