/** 특수 메뉴: 정해진 사람에게만 보이고 열린다 (전재영 E26001) */
export const SPECIAL_USERS: readonly string[] = ["E26001"];

export const isSpecialUser = (empNo: string | null | undefined) => !!empNo && SPECIAL_USERS.includes(empNo.toUpperCase());

/** 특수 메뉴에 속한 화면 · API */
export const SPECIAL_PATHS = [/^\/memos(\/|$)/, /^\/api\/memos(\/|$)/];
