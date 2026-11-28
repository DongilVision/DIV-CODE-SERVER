"use client";

import { useState } from "react";
import { ApiError } from "@/lib/api-client";
import { useFeedback } from "@/components/feedback/FeedbackProvider";

/**
 * 저장 같은 API 동작을 실행하고, 진행 상태와 필드 오류를 관리한다.
 * 필드에 걸린 오류는 fieldErrors 로, 나머지는 토스트로 알린다.
 */
export function useApiAction() {
  const { toast } = useFeedback();
  const [pending, setPending] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  async function run<T>(fn: () => Promise<T>): Promise<T | undefined> {
    setPending(true);
    setFieldErrors({});
    try {
      return await fn();
    } catch (e) {
      if (e instanceof ApiError && e.field) setFieldErrors({ [e.field]: e.message });
      else toast("error", "처리하지 못했습니다", e instanceof Error ? e.message : undefined);
      return undefined;
    } finally {
      setPending(false);
    }
  }

  return { run, pending, fieldErrors, setFieldErrors };
}
