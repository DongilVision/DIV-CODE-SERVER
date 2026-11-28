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
}

export type UserStatus = "ACTIVE" | "DISABLED";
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
  createdAt: string;
  updatedAt: string;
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
