import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useFocusEffect } from "expo-router";
import { useServices } from "@/features/auth/providers/AuthProvider";
import type { TutorSearchFilter, TutorSortOption, TutorSummary } from "@/types/domain";
import { usePagedQuery } from "./usePagedQuery";
import { defaults, type FilterValues } from "../utils/filters";
import { createTutorSearch, type SearchState } from "../utils/tutorSearch";
import { useDiscoveryLocation } from "./useDiscoveryLocation";

export const sorts = {
  distance: "Gần nhất", rating: "Đánh giá cao nhất",
  price_asc: "Học phí thấp đến cao", price_desc: "Học phí cao đến thấp",
} satisfies Record<TutorSortOption, string>;

const empty: readonly TutorSummary[] = [];

export function useDiscovery() {
  const { discovery, subject } = useServices();
  const subjects = usePagedQuery(useCallback((cursor?: string) =>
    subject.listSubjects({ cursor, limit: 30 }), [subject]));
  const location = useDiscoveryLocation(true, true);
  const searchCenter = location.center?.point;
  const [viewMode, setViewMode] = useState<"map" | "list">("map");
  const [appliedFilter, apply] = useState<FilterValues>(defaults);
  const radius = appliedFilter.radiusM;
  const setRadius = (radiusM: FilterValues["radiusM"]) => apply(old => ({ ...old, radiusM }));
  const [sort, setSort] = useState<TutorSortOption>("distance");
  const [selection, setSelection] = useState<string[]>([]);
  const [position, setIndex] = useState(0);
  const index = position < selection.length ? position : 0;
  const select = useCallback((ids: string[]) => { setIndex(0); setSelection(ids); }, []);
  function step(delta: number) {
    if (selection.length) setIndex(i => ((i < selection.length ? i : 0) + delta + selection.length) % selection.length);
  }
  const [query, setQuery] = useState<SearchState>();
  const [search] = useState(createTutorSearch);
  const last = useRef<SearchState | undefined>(undefined);
  const filter = useMemo<TutorSearchFilter | undefined>(() => searchCenter && ({
    ...appliedFilter, center: searchCenter, sort, limit: 24,
  }), [searchCenter, appliedFilter, sort]);



  const load = useCallback((previous?: SearchState["result"], more = false) => {
    if (!filter) return;
    return search.load(discovery, filter, next => {
      last.current = next;
      setQuery(next);
      if (next.phase === "idle" && !next.error) {
        setSelection(old => old.filter(key => next.result?.items.some(t => t.tutorId === key)));
      }
    }, previous, more);
  }, [filter, discovery, search]);

  useEffect(() => { select([]); }, [filter, select]);
  useFocusEffect(useCallback(() => {
    const previous = last.current;
    void load(previous?.filter === filter ? previous?.result : undefined);
    return search.invalidate;
  }, [filter, load, search]));

  const current = query?.filter === filter ? query : undefined;
  const result = current?.result;
  const tutors = result?.items ?? empty;
  const selected = tutors.find(t => t.tutorId === selection[index]);
  const refresh = () => load(result);
  const loadMore = () => load(result, true);
  return { location, subjects, filter, appliedFilter, apply, index, step, radius, setRadius, sort, setSort, viewMode, setViewMode,
    tutors, selection, selected, select, nextCursor: result?.nextCursor,
    loading: !!filter && (!current || current.phase === "loading"),
    refreshing: current?.phase === "refreshing", loadingMore: current?.phase === "loadingMore",
    error: current?.error, refresh, loadMore, retry: current?.retryPage ? loadMore : refresh };
}

export type Discovery = ReturnType<typeof useDiscovery>;
