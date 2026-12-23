import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { useFocusEffect } from "expo-router";
import { useServices } from "@/features/auth/providers/AuthProvider";
import { requestGate } from "../utils/schedule";
import { failedList, type TutorList, type TutorTab } from "../utils/tutorSchedule";

export function useTutorSchedule(history = false) {
  const { session } = useServices();
  const [tab, select] = useState<TutorTab>(history ? "history" : "upcoming");
  const [list, display] = useState<TutorList>({});
  const [now, setNow] = useState(Date.now);
  const [count, setCount] = useState<number>();
  const [gate] = useState(requestGate);
  const focused = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const cache = useRef<Partial<Record<TutorTab,TutorList>>>({});
  const owner = useRef<string | undefined>(undefined);

  const read = useCallback(async (more = false) => {
    const previous = cache.current[tab]?.data;
    if (!focused.current || (more && (!previous?.nextCursor || cache.current[tab]?.loading))) return;
    const current = gate.start();
    function publish(value: TutorList) {
      cache.current[tab] = value;
      display(value);
    }
    function clear() {
      cache.current = {};
      setCount(undefined);
    }
    publish({ data: previous, loading: more ? "more" : "refresh" });
    try {
      // Reload the visible prefix because a new acceptance or cancellation shifts offset cursors.
      const limit = Math.max(5, (previous?.items.length ?? 0) + (more ? 5 : 0));
      const result = await session.getMySessions({ mode:"tutor", group:tab, limit });
      if (!current()) return;
      if (!result.ok) {
        const failure = failedList(previous,result.error,more);
        if (!failure.data && !result.error.retryable) clear();
        publish(failure);
        return;
      }
      const data = result.data;
      if (owner.current !== data.ownerId) clear();
      owner.current = data.ownerId;
      setCount(data.upcomingCount);
      setNow(Date.now());
      publish({ data });

    } catch {
      if (current()) publish(failedList(previous,{code:"NETWORK_ERROR",message:"Không tải được lịch dạy.",retryable:true},more));
    }
  },[session, gate, tab]);

  useFocusEffect(useCallback(() => {
    focused.current = true;
    void read();
    const listener = AppState.addEventListener("change", state => {
      focused.current = state === "active";
      if (focused.current) void read();
      else gate.invalidate();
    });
    return () => {
      focused.current = false;
      clearTimeout(timer.current);
      gate.invalidate();
      listener.remove();
    };
  },[gate,read]));

  useEffect(() => {
    if (!focused.current || !list.data || list.error || list.loading) return;
    const day = 86400000;
    const midnight = day - (now + 7 * 3600000) % day;
    const milestones = tab === "upcoming" ? list.data.items.flatMap(s =>
      [s.checkInOpensAt, s.booking.startAt, s.checkOutOpensAt].map(v => Date.parse(v ?? "") - now)
    ).filter(ms => ms > 0) : [];
    timer.current = setTimeout(() => void read(), Math.min(midnight,...milestones) + 50);
    return () => clearTimeout(timer.current);
  },[list, now, read, tab]);

  function change(next: TutorTab) {
    if (next === tab) return;
    gate.invalidate();
    display(cache.current[next] ?? {});
    select(next);
  }
  return { tab, change, list, count, now, refresh: () => void read(),
    more: () => { if (!list.error) void read(true); }, retry: () => void read(list.failedMore) };
}
