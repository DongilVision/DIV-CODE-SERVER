// 화면과 API가 공유하는 데이터 형태

export type CustomerStatus = "ACTIVE" | "CLOSED";
export type ProjectStatus = "PLANNED" | "ACTIVE" | "CLOSED";
export type DerivedStatus = "ACTIVE" | "CLOSED";

export interface Customer {
  code: string;
  name: string;
  bizNo: string | null;
  salesOwner: string | null;
  status: CustomerStatus;
  memo: string | null;
  projectCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface Project {
  code: string;
  customerCode: string;
  customerName: string;
  name: string;
  pmEmpNo: string | null;
  startDate: string | null;
  endDate: string | null;
  status: ProjectStatus;
  memo: string | null;
  derivedCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface DerivedCode {
  code: string;
  projectCode: string;
  suffix: string;
  name: string;
  status: DerivedStatus;
  memo: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ChangeEvent {
  version: number;
  entityType: string;
  entityCode: string;
  action: "CREATE" | "UPDATE" | "STATUS" | "DELETE";
  payload: unknown;
  actor: string | null;
  createdAt: string;
}

export interface DashboardSummary {
  dataVersion: number;
  customers: { total: number; active: number };
  projects: { total: number; active: number; planned: number };
  derivedCodes: number;
  recentChanges: ChangeEvent[];
  systems: SystemReplica[];
}

export const CUSTOMER_STATUS_LABEL: Record<CustomerStatus, string> = { ACTIVE: "활성", CLOSED: "종료" };
export const PROJECT_STATUS_LABEL: Record<ProjectStatus, string> = { PLANNED: "계획", ACTIVE: "진행", CLOSED: "종료" };
export const DERIVED_STATUS_LABEL: Record<DerivedStatus, string> = { ACTIVE: "사용", CLOSED: "종료" };

export interface SystemReplica {
  clientId: string;
  name: string;
  status: "ACTIVE" | "DISABLED";
  /** 아직 한 번도 보고하지 않았으면 null */
  appliedVersion: number | null;
  reportedAt: string | null;
  /** 대시보드에서 누르면 갈 주소: 첫 번째 돌아갈 주소의 출처 (예: http://div.iptime.org:8080). 없으면 null */
  homeUrl: string | null;
  /** SSO 로 실제 연동됨 = 돌아갈 주소가 있고 공유 DB 계정이 준비됨 — 대시보드 윗줄에 놓는다 */
  linked: boolean;
}

export type UserStatus = "ACTIVE" | "DISABLED";
export type UserRole = "USER" | "ADMIN";
export type GitTeamStatus = "NONE" | "PENDING" | "ACTIVE" | "FAILED" | "SKIPPED" | "REMOVED";

export interface User {
  empNo: string;
  name: string;
  email: string | null;
  phone: string | null;
  slackId: string | null;
  gitId: string | null;
  /** 현재 등록된 GitHub 팀 */
  gitTeamSlug: string | null;
  gitTeamStatus: GitTeamStatus;
  gitTeamMessage: string | null;
  deptCode: string | null;
  deptName: string | null;
  status: UserStatus;
  /** 코드서버 관리 화면 권한 (다른 시스템 권한은 각 시스템이 정한다) */
  role: UserRole;
  createdAt: string;
  updatedAt: string;
}

export const USER_ROLE_LABEL: Record<UserRole, string> = { USER: "일반", ADMIN: "관리자" };

/** 로그인한 사용자 (코드서버 세션) */
export interface SessionUser {
  empNo: string;
  name: string;
  email: string | null;
  deptCode: string | null;
  role: UserRole;
  /** role 이 ADMIN 이거나 CODESERVER_ADMINS 에 있는 사번 */
  isAdmin: boolean;
  /** 특수 메뉴를 보는 사람 (domain/special.ts) */
  special: boolean;
  /** 세션 해시 앞 16자 (SSO 기록 · 토큰 sid) */
  sessionRef: string;
}

/** 로그인 · SSO 유효기간 기본값 (docs/심플SSO설계.txt 5-7) */
/** 대표 URL (GET /api/server-settings/public-url) */
export interface PublicUrlSetting {
  saved: string | null;
  env: string | null;
  effective: string | null;
}

export interface AuthSettings {
  ssoTokenTtlSec: number;
  idpSessionTtlMin: number;
  systemSessionTtlMin: number;
}

/** 연동 시스템의 SSO 설정 */
export interface SystemSso {
  clientId: string;
  name: string;
  status: "ACTIVE" | "DISABLED";
  redirectUris: string[];
  /** null 이면 기본값 */
  ssoTokenTtlSec: number | null;
  sessionTtlMin: number | null;
  dbUser: string | null;
  /** DB 계정이 묶인 접속 IP */
  dbHost: string | null;
  /** 연동 시스템이 /api/sso/connect 로 받아 갈 암호가 등록돼 있는가 */
  dbReady: boolean;
}

export const USER_STATUS_LABEL: Record<UserStatus, string> = { ACTIVE: "재직", DISABLED: "중단" };

export const GIT_TEAM_STATUS_LABEL: Record<GitTeamStatus, string> = {
  NONE: "미연결",
  PENDING: "초대 대기",
  ACTIVE: "팀 등록됨",
  FAILED: "실패",
  SKIPPED: "설정 없음",
  REMOVED: "팀 제외됨",
};

export interface Department {
  code: string;
  name: string;
  gitTeamSlug: string | null;
  status: "ACTIVE" | "CLOSED";
  memberCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface UrlRewrite {
  id: number;
  name: string;
  internalBase: string;
  externalBase: string;
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
}

/** 메모카드 */
export type MemoPriority = "S" | "A" | "B" | "C";
export const MEMO_PRIORITIES: MemoPriority[] = ["S", "A", "B", "C"];
/** 완료율 선택지 (20% 단위) */
export const MEMO_PROGRESS_STEPS = [0, 20, 40, 60, 80, 100] as const;

export interface Memo {
  id: number;
  title: string;
  content: string;
  priority: MemoPriority;
  starred: boolean;
  /** 관련 프로젝트 (없으면 null) */
  projectCode: string | null;
  projectName: string | null;
  /** 완료율 % (20 단위) */
  progress: number;
  /** 손으로 정한 순서 (작을수록 앞) */
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

/** 재물 (GET /api/assets) */
export interface Asset {
  id: number;
  assetNo: string;
  name: string;
  /** 용도 (예: 사무용) */
  purpose: string | null;
  managerEmpNo: string | null;
  managerName: string | null;
  serial: string | null;
  spec: string | null;
  createdAt: string;
  updatedAt: string;
}
