import { useCallback, useEffect, useState } from "react";
import { useFocusEffect } from "expo-router";
import { AppState } from "react-native";
import type { ServiceError, ServiceResponse } from "@/types/common";
import type { Coordinates, TutorReview } from "@/types/domain";
import { useServices } from "@/features/auth/providers/AuthProvider";
import { loadWeek, mergeReviews } from "../utils/tutorDetail";

const failure: ServiceError = {
  code: "UNKNOWN_ERROR", message: "Không tải được dữ liệu. Vui lòng thử lại.", retryable: true,
};

// Local to a keyed tutor screen. Refresh keeps the last result until its replacement arrives.
function useResource<T>(fetch: () => ServiceResponse<T>) {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<{ data?: T; error?: ServiceError; loading: boolean }>({ loading: true });
  const retry = useCallback(() => setAttempt(n => n + 1), []);
  useFocusEffect(useCallback(() => {
    let active = true;
    setState(old => ({ data: old.data, loading: true }));
    void fetch().then(result => {
      if (!active) return;
      if (result.ok) setState({ data: result.data, loading: false });
      else setState({ error: result.error, loading: false });
    }).catch(() => { if (active) setState({ error: failure, loading: false }); });
    return () => { active = false; };
  }, [fetch, attempt]));
  return { ...state, retry, attempt };
}

export function useTutorDetail(tutorId: string, center?: Coordinates) {
  const { discovery } = useServices();
  return useResource(useCallback(() => discovery.getTutorDetail(tutorId, center), [discovery, tutorId, center]));
}

export function useTutorWeek(tutorId: string) {
  const { availability } = useServices();
  const week = useResource(useCallback(() => loadWeek(availability, tutorId, Date.now()), [availability, tutorId]));
  const { data, retry } = week;
  useEffect(() => {
    if (!data) return;
    // Recompute when an interval starts or the Vietnam calendar date rolls over.
    const midnight = Date.parse(data[1].date + "T00:00:00+07:00");
    const next = Math.min(midnight, ...data[0].slots.map(s => Date.parse(s.startAt)));
    const listener = AppState.addEventListener("change", state => {
      if (state === "active" && Date.now() >= next) retry();
    });
    const timer = setTimeout(retry, Math.max(1000, next - Date.now()));
    return () => { clearTimeout(timer); listener.remove(); };
  }, [data, retry]);
  return { ...week, data: week.loading ? undefined : data };
}

type Page = { items: TutorReview[]; nextCursor: string | null; error?: ServiceError; loading: boolean };
export function useTutorReviews(tutorId: string) {
  const { review } = useServices();
  const [request, load] = useState<{ cursor?: string }>({});
  useFocusEffect(useCallback(() => { load({}); }, [tutorId]));
  const [page, setPage] = useState<Page>({ items: [], nextCursor: null, loading: true });
  useEffect(() => {
    let active = true;
    setPage(old => ({ ...old, error: undefined, loading: true }));
    void review.listTutorReviews(tutorId, { cursor: request.cursor, limit: 3 }).then(result => {
      if (!active) return;
      if (!result.ok) {
        setPage(old => ({ ...old, error: result.error, loading: false }));
        return;
      }
      const { items, nextCursor } = result.data;
      setPage(old => ({
        items: mergeReviews(request.cursor ? old.items : [], items),
        nextCursor: nextCursor === request.cursor ? null : nextCursor, loading: false,
      }));
    }).catch(() => { if (active) setPage(old => ({ ...old, loading: false, error: failure })); });
    return () => { active = false; };
  }, [review, tutorId, request]);
  return { ...page, retry: () => load({ ...request }), more: () => {
    if (page.nextCursor && !page.loading) load({ cursor: page.nextCursor });
  } };
}
