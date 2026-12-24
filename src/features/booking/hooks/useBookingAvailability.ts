import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { AppState } from "react-native";
import { useServices } from "@/features/auth/providers/AuthProvider";
import { loadWeek, localDate, type TutorDay } from "@/features/tutor/utils/tutorDetail";
import { starts } from "../utils/booking";

export function useBookingAvailability(tutorId: string, duration: number) {
  const { availability } = useServices();
  const [now, setNow] = useState(Date.now);
  const today = localDate(now);
  const [attempt, retry] = useState(0);
  const [week, setWeek] = useState<{ days?: TutorDay[]; error?: string; today: string; attempt: number }>();
  const current = week?.today === today && week.attempt === attempt ? week : undefined;

  useEffect(() => {
    const timer = setTimeout(() => setNow(Date.now()), 60000 - now % 60000);
    const listener = AppState.addEventListener("change", state => {
      if (state === "active") setNow(Date.now());
    });
    return () => { clearTimeout(timer); listener.remove(); };
  }, [now]);

  useFocusEffect(useCallback(() => {
    if (!tutorId) return;
    let active = true;
    void loadWeek(availability, tutorId, Date.now()).then(response => {
      if (active) setWeek(response.ok ? { today, attempt, days: response.data }
        : { today, attempt, error: response.error.message });
    }).catch(() => {
      if (active) setWeek({ today, attempt, error: "Không tải được lịch trống." });
    });
    return () => { active = false; };
  }, [availability, tutorId, today, attempt]));

  const days = current?.days?.map(day => ({ ...day, times: starts(day.slots, duration, now) }));
  return { today, days, error: current?.error, reload: () => retry(n => n + 1) };
}
