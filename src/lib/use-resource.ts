"use client";

import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "./api-client";

/** GET 데이터를 불러오고 reload 로 다시 불러오는 훅 */
export function useResource<T>(url: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    if (!url) return;
    setLoading(true);
    try {
      setData(await api.get<T>(url));
      setError(null);
    } catch (e) {
      setError(e instanceof ApiError ? e : new ApiError("알 수 없는 오류", 0));
    } finally {
      setLoading(false);
    }
  }, [url]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { data, error, loading, reload, setData };
}
