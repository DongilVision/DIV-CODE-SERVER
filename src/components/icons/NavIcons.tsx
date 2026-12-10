import type { ReactNode, SVGProps } from "react";

/**
 * 코드서버 메뉴 아이콘 세트.
 * 24 격자, 선 굵기 1.8, 둥근 끝. 면(.icon-duo)은 현재 색을 옅게 깔아 두톤으로 보이고,
 * 활성 메뉴에서는 면이 진해진다(layout.css). 색은 currentColor 를 따르므로 테마 포인트 색을 그대로 쓴다.
 */
export type NavIconName =
  | "dashboard"
  | "customers"
  | "projects"
  | "derived"
  | "users"
  | "departments"
  | "settings"
  | "memos"
  | "assets"
  | "systems"
  | "credentials"
  | "security";

const D = { className: "icon-duo", fill: "currentColor", stroke: "none" } as const;

export const NAV_ICON_PATHS: Record<NavIconName, ReactNode> = {
  dashboard: (
    <>
      <rect x="3.5" y="3.5" width="7" height="9" rx="2" {...D} />
      <rect x="3.5" y="3.5" width="7" height="9" rx="2" />
      <rect x="13.5" y="3.5" width="7" height="5" rx="2" />
      <rect x="13.5" y="11.5" width="7" height="9" rx="2" />
      <rect x="3.5" y="15.5" width="7" height="5" rx="2" />
    </>
  ),
  customers: (
    <>
      <path d="M4.5 20.5v-15a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v15z" {...D} />
      <path d="M4.5 20.5v-15a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v15" />
      <path d="M14.5 9.5h3a2 2 0 0 1 2 2v9" />
      <path d="M2.5 20.5h19M8 7.5h3M8 11h3M8 14.5h3" />
    </>
  ),
  projects: (
    <>
      <path d="M3.5 7a2 2 0 0 1 2-2h3.6a2 2 0 0 1 1.5.7l1.3 1.8h6.6a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z" {...D} />
      <path d="M3.5 7a2 2 0 0 1 2-2h3.6a2 2 0 0 1 1.5.7l1.3 1.8h6.6a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z" />
      <path d="m10 11.5-2 2 2 2M14 11.5l2 2-2 2" />
    </>
  ),
  derived: (
    <>
      <path d="M3.5 5.5v5.2a2 2 0 0 0 .6 1.4l7.8 7.8a2 2 0 0 0 2.8 0l5.2-5.2a2 2 0 0 0 0-2.8l-7.8-7.8a2 2 0 0 0-1.4-.6H5.5a2 2 0 0 0-2 2z" {...D} />
      <path d="M3.5 5.5v5.2a2 2 0 0 0 .6 1.4l7.8 7.8a2 2 0 0 0 2.8 0l5.2-5.2a2 2 0 0 0 0-2.8l-7.8-7.8a2 2 0 0 0-1.4-.6H5.5a2 2 0 0 0-2 2z" />
      <circle cx="8" cy="8" r="1.4" fill="currentColor" stroke="none" />
      <path d="m11.5 12.5 3 3" />
    </>
  ),
  users: (
    <>
      <circle cx="9" cy="8" r="3.5" {...D} />
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20a6.5 6.5 0 0 1 13 0" />
      <path d="M16 4.7a3.5 3.5 0 0 1 0 6.6M18.2 14.3A6.5 6.5 0 0 1 21.5 20" />
    </>
  ),
  departments: (
    <>
      <rect x="8.5" y="3" width="7" height="5.5" rx="1.6" {...D} />
      <rect x="8.5" y="3" width="7" height="5.5" rx="1.6" />
      <rect x="2.5" y="15.5" width="7" height="5.5" rx="1.6" />
      <rect x="14.5" y="15.5" width="7" height="5.5" rx="1.6" />
      <path d="M12 8.5V12M6 15.5V14a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v1.5" />
    </>
  ),
  settings: (
    <>
      <circle cx="15" cy="7" r="2.4" {...D} />
      <circle cx="9" cy="17" r="2.4" {...D} />
      <path d="M3.5 7h9.1M17.4 7h3.1M3.5 17h3.1M11.4 17h9.1" />
      <circle cx="15" cy="7" r="2.4" />
      <circle cx="9" cy="17" r="2.4" />
    </>
  ),
  memos: (
    <>
      <path d="M5.5 3.5h13a2 2 0 0 1 2 2v9l-6 6h-9a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2z" {...D} />
      <path d="M5.5 3.5h13a2 2 0 0 1 2 2v9l-6 6h-9a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2z" />
      <path d="M14.5 20.5v-4a2 2 0 0 1 2-2h4M8 8.5h8M8 12h5" />
    </>
  ),
  assets: (
    <>
      <rect x="3.5" y="4.5" width="17" height="11" rx="2" {...D} />
      <rect x="3.5" y="4.5" width="17" height="11" rx="2" />
      <path d="M12 15.5v4M8 19.5h8" />
    </>
  ),
  systems: (
    <>
      <circle cx="12" cy="12" r="3" {...D} />
      <circle cx="12" cy="12" r="3" />
      <path d="M4 11a8 8 0 0 1 13.9-4.6L20 8.5M20 4v4.5h-4.5" />
      <path d="M20 13a8 8 0 0 1-13.9 4.6L4 15.5M4 20v-4.5h4.5" />
    </>
  ),
  credentials: (
    <>
      <circle cx="8" cy="15.5" r="4.5" {...D} />
      <circle cx="8" cy="15.5" r="4.5" />
      <path d="M11.2 12.3 20.5 3M16.5 7l2.5 2.5M14 9.5l2 2" />
    </>
  ),
  security: (
    <>
      <path d="M12 3 19.5 6v5.5c0 4.6-3.2 8.2-7.5 9.5-4.3-1.3-7.5-4.9-7.5-9.5V6z" {...D} />
      <path d="M12 3 19.5 6v5.5c0 4.6-3.2 8.2-7.5 9.5-4.3-1.3-7.5-4.9-7.5-9.5V6z" />
      <path d="m8.8 12 2.2 2.2 4.2-4.4" />
    </>
  ),
};

interface NavIconProps extends Omit<SVGProps<SVGSVGElement>, "name"> {
  name: NavIconName;
  size?: number;
  strokeWidth?: number;
}

export function NavIcon({ name, size = 20, strokeWidth = 1.8, className, ...rest }: NavIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={`nav-icon${className ? ` ${className}` : ""}`}
      {...rest}
    >
      {NAV_ICON_PATHS[name]}
    </svg>
  );
}
