import { router, usePathname } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { useAuth, useServices } from "@/features/auth/providers/AuthProvider";
import { requestId } from "@/features/auth/utils/validation";
import { runOnce } from "@/features/auth/utils/runOnce";
import { requestGate } from "@/features/schedule/utils/schedule";
import { useToast } from "@/shared/components";
import type { TeachingRequest, TeachingRequestPage } from "@/types/domain";
import { afterDecision, requestError } from "../utils/requests";

const size = 5;
type Action = "accept" | "reject";
type Loading = "refresh" | "more" | "sync";
const unavailable = "Không thể tải yêu cầu dạy. Vui lòng thử lại.";

export function useTutorRequests() {
  const { booking, profile } = useServices();
  const { applyMode } = useAuth();
  const { showToast } = useToast();
  const [page, setPage] = useState<TeachingRequestPage>();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState<Loading>();
  const [now, setNow] = useState(Date.now);
  const [needSetup, setNeedSetup] = useState(false);
  const [changing, setChanging] = useState(false);
  const [busy, setBusy] = useState<Record<string,Action>>({});
  const [rejecting, setRejecting] = useState<TeachingRequest>();
  const [gate] = useState(requestGate);
  const cache = useRef<TeachingRequestPage | undefined>(undefined);
  const focused = useRef(false);
  const reading = useRef(false);
  const switching = useRef(false);
  const locks = useRef(new Map<string, Action>());
  const retries = useRef(new Map<string, { reason?: string; id: string }>());

  const publish = useCallback((data?: TeachingRequestPage) => {
    cache.current = data;
    setPage(data);
    setRejecting(row => data?.items.find(item => item.id === row?.id));
  }, []);

  const read = useCallback(async (kind: Loading = "refresh") => {
    const prior = cache.current;
    if (!focused.current || (kind === "more" && (reading.current || !prior?.nextCursor))) return;
    const current = gate.start();
    reading.current = true;
    setLoading(kind);
    setError("");
    // Refresh the entire visible prefix. A withdrawal can shift every offset cursor.
    const limit = Math.max(size, (prior?.items.length ?? 0) + (kind === "more" ? size : 0));

    try {
      const response = await booking.getIncomingRequests({ limit });
      if (!current()) return;
      if (!response.ok) {
        const { code } = response.error;
        if (code === "UNAUTHORIZED" || code === "FORBIDDEN" || code === "INVALID_STATE") publish();
        setError(requestError(response.error));
        if (code === "FORBIDDEN" || code === "INVALID_STATE") {
          const result = await profile.getTutorProfile();
          if (current() && result.ok && !result.data?.activatedAt) setNeedSetup(true);
        }
        return;
      }
      publish(response.data);
      setNow(Date.now());
    } catch {
      if (current()) setError(unavailable);
    } finally {
      if (current()) { reading.current = false; setLoading(undefined); }
    }
  }, [booking, profile, gate, publish]);

  useEffect(() => {
    if (needSetup) applyMode("tutor",false);
  }, [needSetup,applyMode]);

  // A protected redirect can mount the first tutor tab before a focus event is delivered.
  const visible = usePathname() === "/tutor";
  useEffect(() => {
    if (!visible) return;
    focused.current = true;
    void read();
    const app = AppState.addEventListener("change", state => { if (state === "active") void read(); });
    const tick = setInterval(() => setNow(Date.now()), 30000);
    return () => {
      focused.current = false;
      gate.invalidate();
      reading.current = false;
      app.remove();
      clearInterval(tick);
      setRejecting(undefined);
    };
  }, [visible, read, gate]);

  function toggle(value: boolean) {
    const data = cache.current;
    if (!data || data.restricted || data.accepting === value || locks.current.size) return;
    void runOnce(switching, async () => {
      setChanging(true);
      try {
        const result = await profile.saveTutorProfile({ tutorId: data.tutorId, expectedVersion: data.profileVersion,
          accepting: value, requestId: requestId() });
        if (!focused.current || cache.current?.ownerId !== data.ownerId) return;
        if (result.ok) {
          publish({ ...cache.current, accepting: result.data.accepting, profileVersion: result.data.version });
        } else {
          showToast({ type: "error", title: result.error.code === "INVALID_STATE" ?
            "Hồ sơ đã thay đổi. Vui lòng thử lại." : requestError(result.error) });
        }
        await read("sync");
      } catch {
        if (focused.current) showToast({ type: "error", title: "Chưa thể cập nhật trạng thái nhận lớp." });
      } finally { setChanging(false); }
    });
  }

  async function decide(row: TeachingRequest, reason?: string) {
    const action = reason === undefined ? "accept" : "reject";
    if (switching.current || locks.current.has(row.id) || !focused.current ||
        !cache.current?.items.some(item => item.id === row.id && item.version === row.version)) return;
    locks.current.set(row.id,action);
    setBusy(Object.fromEntries(locks.current));
    const key = [row.id,row.version,action].join("/");
    const previous = retries.current.get(key);
    const id = previous && previous.reason === reason ? previous.id : requestId();
    retries.current.set(key,{reason,id});
    const input = { requestId: id, expectedVersion: row.version, bookingId: row.id };
    try {
      const result = reason === undefined ? await booking.acceptBooking(input) :
        await booking.rejectBooking({ ...input, reason });
      const data = cache.current;
      if (!focused.current || !data || data.tutorId !== row.tutorId) return;
      if (result.ok) {
        retries.current.delete(key);
        publish(afterDecision(data,row.id));
        showToast({ type: "success", title: action === "accept" ? "Đã chấp nhận lịch dạy" : "Đã từ chối yêu cầu dạy." });
        if ("session" in result.data) {
          router.navigate({ pathname: "/tutor/schedule", params: { acceptedId: result.data.session.id } });
          return;
        }
      } else {
        showToast({ type: "error", title: requestError(result.error) });
        if (result.error.retryable) return;
      }
      await read("sync");
    } catch {
      if (focused.current) showToast({ type: "error", title: "Chưa xác nhận được kết quả. Hãy thử lại." });
    } finally {
      locks.current.delete(row.id);
      setBusy(Object.fromEntries(locks.current));
    }
  }

  return { page, loading, error, now, changing, busy, toggle, decide, rejecting,
    openReject: setRejecting, closeReject: () => { if (rejecting && !locks.current.has(rejecting.id)) setRejecting(undefined); },
    refresh: () => void read(), more: () => { if (!error) void read("more"); } };
}
