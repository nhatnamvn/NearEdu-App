import { useCallback, useRef, useState } from "react";
import { AppState } from "react-native";
import { useFocusEffect } from "expo-router";
import { useServices } from "@/features/auth/providers/AuthProvider";
import type { LearnerSchedulePage, ScheduleCounts, ScheduleTab } from "@/types/domain";
import type { ServiceError } from "@/types/common";
import { mergePage, requestGate, type ListState } from "../utils/schedule";

const pageSize = 5;
type Cache = Partial<Record<ScheduleTab, ListState>>;
const unavailable: ServiceError = { code: "NETWORK_ERROR", message: "Không tải được lịch. Hãy thử lại.", retryable: true };

export function useLearnerSchedule(initial: ScheduleTab) {
  const { booking } = useServices();
  const [tab, select] = useState(initial);
  const [counts, setCounts] = useState<ScheduleCounts>();
  const [now, setNow] = useState(Date.now);
  const [gate] = useState(requestGate);
  const cache = useRef<Cache>({});
  const [list, setList] = useState<ListState>({});
  const focused = useRef(false);
  const viewer = useRef<string | undefined>(undefined);

  const read = useCallback(async (more = false) => {
    if (!focused.current) return;
    const previous = cache.current[tab]?.data;
    if (more && (!previous?.nextCursor || cache.current[tab]?.loading)) return;
    const current = gate.start();
    function publish(state: ListState) {
      cache.current[tab] = state;
      setList(state);
    }
    function fail(error: ServiceError) {
      if (error.code === "UNAUTHORIZED" || error.code === "FORBIDDEN") {
        cache.current = {};
        setCounts(undefined);
        publish({ error });
      } else publish({ data: previous, error, failedMore: more });
    }
    publish({ data: previous, loading: more ? "more" : "refresh" });
    try {
      const response = await booking.getMyBookings({ schedule: tab, cursor: more ? previous?.nextCursor ?? undefined : undefined,
        limit: more ? pageSize : Math.max(pageSize, previous?.items.length ?? 0) });
      if (!current()) return;
      if (!response.ok) return fail(response.error);
      if (!("counts" in response.data)) return fail(unavailable);
      const page = response.data;
      if (viewer.current !== page.learnerId) cache.current = {};
      viewer.current = page.learnerId;
      for (const key of ["pending", "upcoming", "history"] as const) {
        if (cache.current[key]?.data?.counts[key] !== page.counts[key]) delete cache.current[key];
      }
      setCounts(page.counts);
      if (more && previous && (previous.learnerId !== page.learnerId || previous.counts[tab] !== page.counts[tab])) {
        // Offset cursors are no longer reliable after insertion/removal.
        void read();
        return;
      }
      publish({ data: more ? mergePage(previous, page) : page });
    } catch { if (current()) fail(unavailable); }
  }, [booking, gate, tab]);



  useFocusEffect(useCallback(() => {
    focused.current = true;
    let timer: ReturnType<typeof setTimeout>;
    function tick() {
      clearTimeout(timer);
      const instant = Date.now();
      setNow(instant);
      const data = cache.current[tab]?.data;
      if (tab === "upcoming" && data?.items.some(r => {
        const s = r.session;
        const due = (at?: string) => !!at && Date.parse(at) <= instant;
        return s && ((s.myStatus === "upcoming" && due(r.startAt)) ||
          (!s.canCheckIn && !s.attendance.checkedInAt && due(s.checkInOpensAt)) ||
          (!s.canCheckOut && s.attendance.status === "checked_in" && due(s.checkOutOpensAt)));
      }) && !cache.current[tab]?.loading && !cache.current[tab]?.error) void read();
      timer = setTimeout(tick, 60000 - instant % 60000);
    }
    function resume() { void read(); tick(); }
    resume();
    const listener = AppState.addEventListener("change", state => {
      if (state === "active") resume();
      else clearTimeout(timer);
    });
    return () => { focused.current = false; gate.invalidate(); listener.remove(); clearTimeout(timer); };
  }, [gate, read, tab]));

  function change(next: ScheduleTab) {
    if (next === tab) return;
    gate.invalidate();
    setList(cache.current[next] ?? {});
    select(next);
  }

  function invalidate(id: string, withdrawn: boolean) {
    gate.invalidate();
    const data = cache.current.pending?.data;
    cache.current = {};
    if (data && withdrawn) {
      const items = data.items.filter(row => row.id !== id);
      const updated = { ...data.counts, pending: Math.max(0, data.counts.pending - 1), history: data.counts.history + 1 };
      const next: LearnerSchedulePage = { ...data, items, counts: updated,
        nextCursor: null };
      cache.current.pending = { data: next };
      setCounts(updated);
    } else setCounts(undefined);
    setList(cache.current.pending ?? {});
    void read();
  }

  return { tab, change, list, counts, now, invalidate,
    refresh: () => void read(), more: () => void read(true) };
}
