import { useCallback } from "react";
import { useServices } from "@/features/auth/providers/AuthProvider";
import type { TutorSearchFilter } from "@/types/domain";
import type { FilterValues } from "../utils/filters";
import { usePagedQuery } from "./usePagedQuery";

export function useFilterPreview(applied: TutorSearchFilter, draft: FilterValues) {
  const { discovery } = useServices();
  const { center, sort, limit } = applied;
  const fetch = useCallback((cursor?: string) =>
    discovery.searchTutors({ ...draft, center, sort, limit, cursor }), [discovery, draft, center, sort, limit]);
  const preview = usePagedQuery(fetch, 300);
  return { count: preview.items?.length, loading: preview.loading, error: preview.error, retry: preview.retry };
}
