// 입력 검증 스키마 (API 요청 본문)
import { z } from "zod";
import { SUFFIX_RE } from "./codes";
import { normalizeBase } from "./url-rewrite";

// undefined = "변경 없음", 빈 문자열·null = "값 지움"
const optText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullable()
    .optional()
    .transform((v) => (v === undefined ? undefined : v || null));
const optDate = z
  .union([z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "날짜 형식은 YYYY-MM-DD 입니다."), z.literal("")])
  .nullable()
  .optional()
  .transform((v) => (v === undefined ? undefined : v || null));

export const customerCreateSchema = z.object({
  name: z.string().trim().min(1, "고객사명을 입력하세요.").max(200),
  bizNo: optText(20),
  salesOwner: optText(20),
  memo: optText(2000),
});

export const customerUpdateSchema = customerCreateSchema.partial().extend({
  status: z.enum(["ACTIVE", "CLOSED"]).optional(),
});

export const projectCreateSchema = z
  .object({
    customerCode: z.string().regex(/^C\d{5}$/, "고객사를 선택하세요."),
    name: z.string().trim().min(1, "프로젝트명을 입력하세요.").max(200),
    year: z.number().int().min(2000).max(2099).optional(),
    pmEmpNo: optText(20),
    startDate: optDate,
    endDate: optDate,
    status: z.enum(["PLANNED", "ACTIVE", "CLOSED"]).optional(),
    memo: optText(2000),
  })
  .refine((v) => !v.startDate || !v.endDate || v.startDate <= v.endDate, {
    message: "종료일은 시작일 이후여야 합니다.",
    path: ["endDate"],
  });

export const projectUpdateSchema = z.object({
  name: z.string().trim().min(1).max(200).optional(),
  pmEmpNo: optText(20),
  startDate: optDate,
  endDate: optDate,
  status: z.enum(["PLANNED", "ACTIVE", "CLOSED"]).optional(),
  memo: optText(2000),
});

export const derivedCreateSchema = z.object({
  name: z.string().trim().min(1, "파생 코드 이름을 입력하세요.").max(200),
  suffix: z
    .string()
    .trim()
    .toUpperCase()
    .regex(SUFFIX_RE, "접미어는 알파벳 2자리입니다.")
    .optional()
    .or(z.literal("").transform(() => undefined)),
  memo: optText(2000),
});

export const derivedUpdateSchema = z.object({
  name: z.string().trim().min(1).max(200).optional(),
  status: z.enum(["ACTIVE", "CLOSED"]).optional(),
  memo: optText(2000),
});

export type CustomerCreateInput = z.infer<typeof customerCreateSchema>;
export type CustomerUpdateInput = z.infer<typeof customerUpdateSchema>;
export type ProjectCreateInput = z.infer<typeof projectCreateSchema>;
export type ProjectUpdateInput = z.infer<typeof projectUpdateSchema>;
export type DerivedCreateInput = z.infer<typeof derivedCreateSchema>;
export type DerivedUpdateInput = z.infer<typeof derivedUpdateSchema>;

// 사용자: 사번은 키라서 등록 후 바꾸지 않는다
const phone = z
  .string()
  .trim()
  .regex(/^(\+?\d[\d-]{6,18}\d)?$/, "전화번호는 숫자와 - 만 입력하세요. 예) 010-1234-5678")
  .nullable()
  .optional()
  .transform((v) => (v === undefined ? undefined : v || null));
const slackId = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^([UW][A-Z0-9]{6,20})?$/, "Slack ID는 U 또는 W로 시작하는 멤버 ID입니다. 예) U04ABCDEF")
  .nullable()
  .optional()
  .transform((v) => (v === undefined ? undefined : v || null));
const email = z
  .union([z.email("이메일 형식이 올바르지 않습니다."), z.literal("")])
  .nullable()
  .optional()
  .transform((v) => (v === undefined ? undefined : v ? v.toLowerCase() : null));

const gitId = z
  .string()
  .trim()
  .regex(/^([A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38})?$/, "GitHub 사용자명 형식이 아닙니다. (영문·숫자·-, 39자 이하)")
  .nullable()
  .optional()
  .transform((v) => (v === undefined ? undefined : v || null));

export const userCreateSchema = z.object({
  empNo: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{2,20}$/, "사번은 영문 대문자·숫자 2~20자입니다."),
  name: z.string().trim().min(1, "이름을 입력하세요.").max(100),
  email,
  phone,
  slackId,
  gitId,
  deptCode: optText(20),
});

export const userUpdateSchema = userCreateSchema.omit({ empNo: true }).partial().extend({
  status: z.enum(["ACTIVE", "DISABLED"]).optional(),
});

export type UserCreateInput = z.infer<typeof userCreateSchema>;
export type UserUpdateInput = z.infer<typeof userUpdateSchema>;

// 조직(부서)
const teamSlug = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^([a-z0-9][a-z0-9_.-]{0,99})?$/, "GitHub 팀 slug 형식이 아닙니다. 예) vision-dev")
  .nullable()
  .optional()
  .transform((v) => (v === undefined ? undefined : v || null));

export const departmentCreateSchema = z.object({
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{2,20}$/, "조직 코드는 영문 대문자·숫자 2~20자입니다."),
  name: z.string().trim().min(1, "조직 이름을 입력하세요.").max(100),
  gitTeamSlug: teamSlug,
});

export const departmentUpdateSchema = departmentCreateSchema.omit({ code: true }).partial().extend({
  status: z.enum(["ACTIVE", "CLOSED"]).optional(),
});

export type DepartmentCreateInput = z.infer<typeof departmentCreateSchema>;
export type DepartmentUpdateInput = z.infer<typeof departmentUpdateSchema>;

// URL 대치 규칙
const baseUrl = (label: string) =>
  z
    .string()
    .trim()
    .min(1, `${label}를 입력하세요.`)
    .refine((v) => normalizeBase(v) !== null, `${label}는 http:// 또는 https:// 로 시작하는 주소입니다.`)
    .transform((v) => normalizeBase(v)!);

export const urlRewriteCreateSchema = z
  .object({
    name: z.string().trim().min(1, "이름을 입력하세요.").max(100),
    internalBase: baseUrl("내부 주소"),
    externalBase: baseUrl("외부 주소"),
    enabled: z.boolean().optional(),
  })
  .refine((v) => v.internalBase !== v.externalBase, { message: "내부 주소와 외부 주소가 같습니다.", path: ["externalBase"] });

export const urlRewriteUpdateSchema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  internalBase: baseUrl("내부 주소").optional(),
  externalBase: baseUrl("외부 주소").optional(),
  enabled: z.boolean().optional(),
});

export type UrlRewriteCreateInput = z.infer<typeof urlRewriteCreateSchema>;
export type UrlRewriteUpdateInput = z.infer<typeof urlRewriteUpdateSchema>;
