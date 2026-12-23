import { useCallback, useRef, useState } from "react";
import { useFocusEffect } from "expo-router";
import { useServices } from "@/features/auth/providers/AuthProvider";
import { loadTutorProfile, type TutorProfileData } from "./tutorProfile";
import { profileError } from "./useCurrentProfile";

export function useTutorProfile() {
  const api = useServices();
  const sequence = useRef(0);
  const [data, setData] = useState<TutorProfileData>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const refresh = useCallback(async () => {
    const id = ++sequence.current;
    setLoading(true);
    const fallback = "Không tải được hồ sơ gia sư. Vui lòng thử lại.";
    try {
      const result = await loadTutorProfile(api);
      if (sequence.current !== id) return;
      setData(result.ok ? result.data : undefined);
      setError(result.ok ? "" : profileError(result.error, fallback));
    } catch {
      if (sequence.current === id) { setData(undefined); setError(fallback); }
    } finally {
      if (sequence.current === id) setLoading(false);
    }
  }, [api]);
  useFocusEffect(useCallback(() => {
    void refresh();
    return () => { sequence.current++; };
  }, [refresh]));
  return { data, loading, error, refresh };
}
