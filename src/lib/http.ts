import "server-only";
import { NextResponse } from "next/server";
import { ZodError, type ZodType } from "zod";
import { AppError } from "./errors";
import { CodeRuleError } from "@/domain/codes";

export function ok<T>(data: T, status = 200) {
  return NextResponse.json({ data }, { status });
}

export async function parseBody<T>(req: Request, schema: ZodType<T>): Promise<T> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    throw new AppError("요청 본문이 JSON 형식이 아닙니다.");
  }
  return schema.parse(raw);
}

/** 라우트 핸들러 공통 오류 처리 */
export function handle<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    try {
      return await fn(...args);
    } catch (err) {
      if (err instanceof ZodError) {
        const issue = err.issues[0];
        return NextResponse.json(
          { error: { code: "VALIDATION", message: issue?.message ?? "입력값이 올바르지 않습니다.", field: issue?.path.join(".") } },
          { status: 422 },
        );
      }
      if (err instanceof AppError) {
        return NextResponse.json({ error: { code: err.code, message: err.message, field: err.field } }, { status: err.status });
      }
      if (err instanceof CodeRuleError) {
        return NextResponse.json({ error: { code: "CODE_RULE", message: err.message } }, { status: 409 });
      }
      console.error(err);
      return NextResponse.json({ error: { code: "INTERNAL", message: "서버 오류가 발생했습니다." } }, { status: 500 });
    }
  };
}
