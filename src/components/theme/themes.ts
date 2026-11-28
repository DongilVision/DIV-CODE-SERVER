// 테마 목록. 실제 색 값은 src/styles/tokens.css 의 [data-theme] 블록에 있다.
// 포인트 색은 동일비전 로고의 남색·하늘색·초록에서 가져왔다.
export type ThemeMode = "light" | "dark";

export interface ThemeDef {
  id: string;
  name: string;
  mode: ThemeMode;
  description: string;
  /** 설정 화면 미리보기용 [배경, 표면, 강조, 글자] */
  swatch: [string, string, string, string];
}

export const THEMES: ThemeDef[] = [
  { id: "light-navy", name: "네이비", mode: "light", description: "흰 바탕에 로고 남색", swatch: ["#f4f5f9", "#ffffff", "#232b8f", "#141833"] },
  { id: "light-sky", name: "스카이", mode: "light", description: "맑은 청회색에 로고 하늘색", swatch: ["#edf3f7", "#fbfdfe", "#1683bd", "#0f2230"] },
  { id: "light-green", name: "그린", mode: "light", description: "부드러운 미색에 로고 초록", swatch: ["#f3f5ef", "#fefefb", "#4f8a0b", "#1b2312"] },
  { id: "dark-graphite", name: "그래파이트", mode: "dark", description: "중립 다크에 밝은 남색", swatch: ["#0f1115", "#171a20", "#7f89ff", "#e7e9ee"] },
  { id: "dark-midnight", name: "미드나이트", mode: "dark", description: "로고 남색 바탕에 하늘색", swatch: ["#0a0d24", "#11153a", "#3eb5ec", "#e8eaf7"] },
  { id: "dark-forest", name: "포레스트", mode: "dark", description: "짙은 숲색에 로고 초록", swatch: ["#0b110f", "#131b18", "#9ccf3a", "#e3ece7"] },
];

export const DEFAULT_THEME = "light-navy";
export const THEME_STORAGE_KEY = "codeserver.theme";

/** 첫 화면 깜빡임 없이 테마를 적용하는 인라인 스크립트 */
export const themeInitScript = `(function(){try{var t=localStorage.getItem("${THEME_STORAGE_KEY}");var ok=${JSON.stringify(
  THEMES.map((t) => t.id),
)};if(!t||ok.indexOf(t)<0){t=window.matchMedia("(prefers-color-scheme: dark)").matches?"dark-midnight":"${DEFAULT_THEME}"}document.documentElement.dataset.theme=t}catch(e){document.documentElement.dataset.theme="${DEFAULT_THEME}"}})();`;
