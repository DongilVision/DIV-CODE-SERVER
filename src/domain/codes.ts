// 코드 형식 규칙(순수 함수). 서버와 화면이 함께 쓴다.
//  고객사   : C + 4자리 일련번호        예) C0123  (2026-12-19 5자리 → 4자리)
//  프로젝트 : P + 연도 2자리 + 2자리     예) P2642  (2026-12-19 3자리 → 2자리)
//  파생 코드: 프로젝트 코드 + "-" + 대문자 2자리  예) P2642-AB

export const CUSTOMER_CODE_RE = /^C\d{4}$/;
export const PROJECT_CODE_RE = /^P\d{4}$/;
export const DERIVED_CODE_RE = /^(P\d{4})-([A-Z]{2})$/;
export const SUFFIX_RE = /^[A-Z]{2}$/;

export const CUSTOMER_SEQ_MAX = 9_999;
export const PROJECT_SEQ_MAX = 99;
export const SUFFIX_COUNT = 26 * 26; // AA..ZZ = 676

export class CodeRuleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CodeRuleError";
  }
}

export function formatCustomerCode(seq: number): string {
  if (!Number.isInteger(seq) || seq < 1 || seq > CUSTOMER_SEQ_MAX) {
    throw new CodeRuleError(`고객사 일련번호는 1~${CUSTOMER_SEQ_MAX} 범위여야 합니다.`);
  }
  return `C${String(seq).padStart(4, "0")}`;
}

/** 연도(4자리 또는 2자리)를 2자리 문자열로 */
export function yearToYY(year: number): string {
  const yy = year >= 100 ? year % 100 : year;
  if (!Number.isInteger(yy) || yy < 0 || yy > 99) throw new CodeRuleError("연도가 올바르지 않습니다.");
  return String(yy).padStart(2, "0");
}

export function formatProjectCode(year: number, seq: number): string {
  if (!Number.isInteger(seq) || seq < 1 || seq > PROJECT_SEQ_MAX) {
    throw new CodeRuleError(`프로젝트 일련번호는 연도별 1~${PROJECT_SEQ_MAX} 범위입니다.`);
  }
  return `P${yearToYY(year)}${String(seq).padStart(2, "0")}`;
}

export function parseProjectCode(code: string): { yy: string; seq: number } | null {
  if (!PROJECT_CODE_RE.test(code)) return null;
  return { yy: code.slice(1, 3), seq: Number(code.slice(3)) };
}

/** 0 → AA, 1 → AB, ... 675 → ZZ */
export function indexToSuffix(index: number): string {
  if (!Number.isInteger(index) || index < 0 || index >= SUFFIX_COUNT) {
    throw new CodeRuleError("파생 코드는 프로젝트당 AA~ZZ(676개)까지 발급할 수 있습니다.");
  }
  const a = "A".charCodeAt(0);
  return String.fromCharCode(a + Math.floor(index / 26), a + (index % 26));
}

export function suffixToIndex(suffix: string): number {
  if (!SUFFIX_RE.test(suffix)) throw new CodeRuleError("파생 접미어는 대문자 알파벳 2자리여야 합니다.");
  const a = "A".charCodeAt(0);
  return (suffix.charCodeAt(0) - a) * 26 + (suffix.charCodeAt(1) - a);
}

/** 이미 쓰인 접미어를 피해 가장 앞선 빈 접미어를 고른다 */
export function nextFreeSuffix(used: Iterable<string>): string {
  const taken = new Set(used);
  for (let i = 0; i < SUFFIX_COUNT; i++) {
    const s = indexToSuffix(i);
    if (!taken.has(s)) return s;
  }
  throw new CodeRuleError("이 프로젝트의 파생 코드(AA~ZZ)를 모두 발급했습니다.");
}

export function formatDerivedCode(projectCode: string, suffix: string): string {
  if (!PROJECT_CODE_RE.test(projectCode)) throw new CodeRuleError("프로젝트 코드 형식(PYYSS)이 아닙니다.");
  if (!SUFFIX_RE.test(suffix)) throw new CodeRuleError("파생 접미어는 대문자 알파벳 2자리여야 합니다.");
  return `${projectCode}-${suffix}`;
}

export function parseDerivedCode(code: string): { projectCode: string; suffix: string } | null {
  const m = DERIVED_CODE_RE.exec(code);
  return m ? { projectCode: m[1], suffix: m[2] } : null;
}

/** 한국 시간 기준 현재 연도 */
export function currentYearKST(now: Date = new Date()): number {
  return new Date(now.getTime() + 9 * 3600_000).getUTCFullYear();
}
