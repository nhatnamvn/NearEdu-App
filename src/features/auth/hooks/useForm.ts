import { useCallback, useRef, useState, type ComponentRef } from "react";
import { AppState, BackHandler, Keyboard, type TextInput } from "react-native";
import { useFocusEffect } from "expo-router";
import type { OtpChallenge } from "@/types/domain";
import { runOnce } from "../utils/runOnce";
import { timing } from "../utils/validation";

export function useForm() {
  const fields = useRef<Record<string, ComponentRef<typeof TextInput> | null>>({});
  const locked = useRef(false);
  useFocusEffect(useCallback(() => {
    const back = BackHandler.addEventListener("hardwareBackPress", () => locked.current);
    return () => back.remove();
  }, []));
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string,string | undefined>>({});
  const bind = (name: string) => ({
    ref: (input: ComponentRef<typeof TextInput> | null) => { fields.current[name] = input; },
    error: errors[name],
    disabled: busy,
    onChange: () => setErrors(old => ({ ...old, [name]: undefined, form: undefined })),
  });
  function validate(next: typeof errors) {
    setErrors(next);
    const first = Object.keys(next).find(key => next[key]);
    if (first) fields.current[first]?.focus();
    return !first;
  }
  function run(task: () => Promise<void>) {
    return runOnce(locked, async () => {
      setBusy(true);
      setErrors({});
      Keyboard.dismiss();
      try { await task(); }
      catch { setErrors({ form: "Đã xảy ra lỗi. Vui lòng thử lại." }); }
      finally { setBusy(false); }
    });
  }
  return { busy, errors, setErrors, bind, validate, run, focus: (key: string) => fields.current[key]?.focus() };
}

export function useChallengeTime(challenge?: OtpChallenge) {
  const [now, setNow] = useState(Date.now);
  useFocusEffect(useCallback(() => {
    if (!challenge) return;
    const tick = () => setNow(Date.now());
    tick();
    const timer = setInterval(tick, 1000);
    const subscription = AppState.addEventListener("change", state => { if (state === "active") tick(); });
    return () => { clearInterval(timer); subscription.remove(); };
  }, [challenge]));
  return timing(challenge, now);
}
