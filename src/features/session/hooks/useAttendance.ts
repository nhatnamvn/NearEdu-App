import * as Location from "expo-location";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Linking } from "react-native";
import { useFocusEffect } from "expo-router";
import { useServices } from "@/features/auth/providers/AuthProvider";
import { useToast } from "@/shared/components";
import type { SessionSummary } from "@/types/domain";
import type { ActiveMode } from "@/shared/navigation/types";
import { permissionState } from "@/services/deviceLocation";
import { locateForAttendance, nextAction, participantRecord, submitAttendance, type PositionState } from "../utils/attendance";

let serial = 0;

export function useAttendance(data: SessionSummary, mode: ActiveMode, refresh: () => Promise<void>, complete: () => void) {
  const services = useServices();
  const { showToast } = useToast();
  const [location, setLocation] = useState<PositionState>();
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState<"permission" | "locate" | "submit">();
  const locked = useRef(false);
  const generation = useRef(0);
  const action = nextAction(data, mode);
  const record = participantRecord(data, mode);

  useFocusEffect(useCallback(() => {
    let revision = 0;
    async function check() {
      const token = ++revision;
      if (!action) return;
      const state = await permissionState(Location);
      if (token === revision && !locked.current) setLocation({ state });
    }
    void check();
    const listener = AppState.addEventListener("change", state => { if (state === "active") void check(); });
    return () => { revision++; listener.remove(); };
  }, [action]));

  useFocusEffect(useCallback(() => {
    return () => { generation.current++; locked.current = false; setBusy(undefined); setLocation(undefined); };
  }, [data.id, mode]));

  useEffect(() => {
    if (!location || !("timestamp" in location)) return;
    const timer = setTimeout(() => setLocation({ state: "stale" }), Math.max(0, location.timestamp + 30000 - Date.now()));
    return () => clearTimeout(timer);
  }, [location]);

  async function run(task: NonNullable<typeof busy>) {
    if (!action || !record || locked.current) return;
    const token = generation.current;
    const active = () => token === generation.current;
    const locate = () => locateForAttendance(Location, Location.Accuracy.High, data.booking.meetingPlace.point);
    locked.current = true;
    setBusy(task);
    setFailure("");
    try {
      if (task === "permission") {
        if (location?.state === "blocked") await Linking.openSettings();
        else {
          const state = await permissionState(Location, true);
          if (active()) setLocation({ state });
        }
      } else if (task === "locate") {
        const result = await locate();
        if (active()) setLocation(result);
      } else {
        const result = await submitAttendance(services, data, mode, locate, active,
          "attendance-" + Date.now() + "-" + ++serial);
        if (!active() || !result) return;
        setLocation(result.position);
        if (result.error) {
          setFailure(result.error.message);
          await refresh();
        } else if (result.record?.status === "checked_out") {
          complete();
        } else if (result.record?.status === "checked_in") {
          setLocation({ state: "granted" });
          showToast({ type: "success", title: "Đã check-in" });
          await refresh();
        }
      }
    } catch {
      if (active()) setFailure("Không thực hiện được thao tác. Vui lòng thử lại.");
    } finally {
      if (active()) { locked.current = false; setBusy(undefined); }
    }
  }
  return { location, busy, failure, run, action, record };
}

export type AttendanceModel = ReturnType<typeof useAttendance>;
