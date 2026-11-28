/* 동일비전 로고. 라이트/다크 테마에 맞는 이미지를 CSS 로 골라 보여 준다 */
export function BrandLogo({ variant = "full", height = 28 }: { variant?: "full" | "mark"; height?: number }) {
  const base = variant === "full" ? "div-logo" : "div-mark";
  return (
    <span className="brand-logo" style={{ height }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/brand/${base}.png`} alt="동일비전" className="brand-logo__light" height={height} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/brand/${base}-dark.png`} alt="" aria-hidden className="brand-logo__dark" height={height} />
    </span>
  );
}
