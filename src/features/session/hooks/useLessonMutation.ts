import { useCallback, useRef, useState } from "react";
import { useFocusEffect } from "expo-router";
import { Keyboard } from "react-native";
import { useToast } from "@/shared/components";
import type { ServiceResponse } from "@/types/common";

let next = 0;

export function useLessonMutation(refresh: () => Promise<void> | void) {
  const { showToast } = useToast();
  const lock = useRef(false);
  const generation = useRef(0);
  useFocusEffect(useCallback(() => () => { generation.current++; }, []));
  const retry = useRef<{ key: string; id: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function send<T>(key: string, operation: (id: string) => ServiceResponse<T>, title: string, done: () => void) {
    if (lock.current) return;
    Keyboard.dismiss();
    lock.current = true;
    const token = generation.current;
    setBusy(true);
    setError("");
    if (retry.current?.key !== key) retry.current = { key, id: "lesson-" + Date.now() + "-" + ++next };
    try {
      const result = await operation(retry.current.id);
      if (token !== generation.current) return;
      if (!result.ok) {
        setError(result.error.message);
        if (!result.error.retryable) retry.current = null;
        await refresh();
        return;
      }
      retry.current = null;
      showToast({ type: "success", title });
      done();
    } catch {
      if (token === generation.current) {
        setError("Kết nối bị gián đoạn. Hãy kiểm tra trạng thái trước khi thử lại.");
        await refresh();
      }
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return { busy, error, setError, send };
}
