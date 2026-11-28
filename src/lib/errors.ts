/** 화면에 그대로 보여 줄 수 있는 업무 오류 */
export class AppError extends Error {
  constructor(
    message: string,
    public readonly status: number = 400,
    public readonly code: string = "BAD_REQUEST",
    /** 화면에서 이 오류를 표시할 입력 필드 */
    public readonly field?: string,
  ) {
    super(message);
    this.name = "AppError";
  }
}

export const notFound = (what: string) => new AppError(`${what}을(를) 찾을 수 없습니다.`, 404, "NOT_FOUND");
export const conflict = (message: string, field?: string) => new AppError(message, 409, "CONFLICT", field);
