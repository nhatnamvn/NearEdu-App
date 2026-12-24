import { useEffect, useState } from "react";
import type { PaginatedResult, ServiceResponse } from "@/types/common";
import { collectPages } from "../utils/filters";

type FetchPage<T> = (cursor?: string) => ServiceResponse<PaginatedResult<T>>;

// Small catalogues, preview counts and scenario results. The memoized fetch
// function identifies the request, including its draft and search origin.
export function usePagedQuery<T>(fetchPage?: FetchPage<T>, debounce = 0) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{
    query: FetchPage<T>; attempt: number; items?: T[]; error?: string; offline?: boolean;
  }>();
  useEffect(() => {
    if (!fetchPage) return;
    let active = true;
    const query = fetchPage;
    const run = async () => {
      try {
        const response = await collectPages(query, () => active);
        if (!active || !response) return;
        setResult(response.ok ? { query, attempt, items: response.data } :
          { query, attempt, error: response.error.message, offline: response.error.code === "OFFLINE" });
      } catch {
        if (active) setResult({ query, attempt, error: "Không tải được dữ liệu. Vui lòng thử lại." });
      }
    };
    const timer = setTimeout(run, debounce);
    return () => { active = false; clearTimeout(timer); };
  }, [fetchPage, attempt, debounce]);

  const current = result && result.query === fetchPage && result.attempt === attempt ? result : undefined;
  return { items: current?.items, error: current?.error, offline: current?.offline,
    loading: !!fetchPage && !current, retry: () => setAttempt(n => n + 1) };
}
