import { useCallback, useRef, useState } from "react";
import { AppState } from "react-native";
import { useFocusEffect } from "expo-router";
import { useServices } from "@/features/auth/providers/AuthProvider";
import type { SessionSummary } from "@/types/domain";
import type { ServiceError } from "@/types/common";

export function useSessionDetail(id: string, mode: "learner" | "tutor" = "learner") {
  const { session } = useServices();
  const [data, setData] = useState<SessionSummary>();
  const [error, setError] = useState<ServiceError>();
  const [loading, setLoading] = useState(true);
  const ticket = useRef(0);
  const focused = useRef(false);
  const refresh = useCallback(async () => {
    if (!focused.current) return;
    const current = ++ticket.current;
    if (!id || !/^[\w-]+$/.test(id)) {
      setError({ code: "VALIDATION_ERROR", message: "Mã buổi học không hợp lệ.", retryable: false });
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const result = await session.getSessionDetail(id,mode);
      if (ticket.current !== current) return;
      if (result.ok) {
        setData(result.data);
        setError(undefined);
      } else {
        setError(result.error);
        if (!result.error.retryable) setData(undefined);
      }
    } catch {
      if (ticket.current === current) setError({ code: "NETWORK_ERROR", message: "Không tải được buổi học.", retryable: true });
    } finally { if (ticket.current === current) setLoading(false); }
  }, [session, id, mode]);

  useFocusEffect(useCallback(() => {
    focused.current = true;
    void refresh();
    const listener = AppState.addEventListener("change", state => { if (state === "active") void refresh(); });
    return () => { focused.current = false; ticket.current++; listener.remove(); };
  }, [refresh]));

  useFocusEffect(useCallback(() => {
    if (!data || error || (data.myStatus !== "upcoming" && data.myStatus !== "in_progress")) return;
    const now = data.serverNow ? Date.parse(data.serverNow) : Date.now();
    const after = (instant?: string) => Date.parse(instant ?? "") + 1;
    const openings = [data.submitDeadlineAt, data.checkInOpensAt, data.booking.startAt, data.checkOutOpensAt, data.booking.endAt, data.checkOutClosesAt];
    const next = [after(data.freeCancellationUntil), after(data.reportAfter), ...openings.map(t => Date.parse(t ?? ""))]
      .filter(t => t > now);
    // Refresh server flags at the boundary, including changes from the other participant.
    if (!next.length) return;
    const timeout = setTimeout(refresh, Math.min(2147483647, Math.min(...next) - now + 100));
    return () => clearTimeout(timeout);
  }, [data, error, refresh]));

  return { data, error, loading, refresh };
}
