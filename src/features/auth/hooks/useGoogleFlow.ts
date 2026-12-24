import { useEffect, useRef, useState } from "react";
import { router } from "expo-router";
import type { GoogleInput, GoogleResult } from "@/types/domain";
import type { ActiveMode } from "@/shared/navigation/types";
import type { DevelopmentGoogleProvider } from "@/services/createServices";
import { googlePhoneError } from "@/services/googlePhone";
import { useAuth, useServices } from "../providers/AuthProvider";
import { otpError, phoneError, requestId, required } from "../utils/validation";
import { useChallengeTime, useForm } from "./useForm";

type Command<T> = T extends GoogleInput ? Omit<T, "flowId" | "requestId"> : never;

export function useGoogleFlow(provider: DevelopmentGoogleProvider, close: () => void) {
  const { auth } = useServices();
  const { establish } = useAuth();
  const form = useForm();
  const flow = useRef<string | undefined>(undefined);
  const [step, setStep] = useState<Exclude<GoogleResult, { stage: "signedIn" }>>();
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [mode, select] = useState<ActiveMode>("learner");
  const [committing, setCommitting] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [password, setPassword] = useState("");
  const time = useChallengeTime(step?.stage === "otp" ? step.challenge : undefined);

  useEffect(() => () => {
    if (flow.current) provider.cancel(flow.current);
    flow.current = undefined;
  }, [provider]);

  function leave(another = false) {
    if (flow.current) provider.cancel(flow.current);
    flow.current = undefined;
    if (!another) return close();
    setStep(undefined);
    setVerifying(false);
    setPassword("");
    setPhone("");
    setOtp("");
    select("learner");
    form.setErrors({});
  }

  function send(command: Command<GoogleInput>, choice?: string) {
    return form.run(async () => {
      if (choice) flow.current = provider.select(choice);
      const flowId = flow.current;
      if (!flowId) return;
      const result = await auth.google({ ...command, flowId, requestId: requestId() });
      if (flowId !== flow.current) return;
      if (!result.ok) {
        const field = result.error.code === "VALIDATION_ERROR" && command.action === "verify" ? "otp" : "form";
        form.setErrors({ [field]: result.error.message });
        if (field === "otp") setOtp("");
        return;
      }
      const next = result.data;
      setOtp("");
      if (next.stage !== "signedIn") {
        setStep(next);
        return;
      }
      flow.current = undefined;
      setPassword("");
      setCommitting(true);
      try { await establish(async () => ({ ok: true, data: next.mode })); }
      finally { setCommitting(false); }
    });
  }

  function back() {
    if (form.busy) return;
    if (step?.stage === "otp" || step?.stage === "role") return send({ action: "change" });
    if (verifying) {
      setVerifying(false);
      setPassword("");
      form.setErrors({});
      return;
    }
    leave();
  }

  function submit() {
    if (step?.stage === "phone" && form.validate({phone: required(phone) ?? phoneError(phone) ?? googlePhoneError(phone)}))
      return send({ action: "phone", phone });
    if (step?.stage === "otp" && !time.expired && form.validate({otp:otpError(otp)}))
      return send({ action: "verify", challengeId: step.challenge.id, otp });
    if (step?.stage === "role") return send({ action: "complete", initialMode: mode });
    if (step?.stage === "link" && verifying && form.validate({password: required(password)}))
      return send({ action: "link", password, confirm: true });
  }
  function resend() {
    if (step?.stage === "otp" && !time.seconds) return send({ action: "resend", challengeId: step.challenge.id });
  }
  function recover() {
    leave();
    router.push("/forgot-password");
  }
  return { ...form, committing, step, phone, setPhone, otp, setOtp, time, mode, select, password, setPassword, verifying,
    verify: () => setVerifying(true), another: () => leave(true), cancel: () => leave(), recover,
    choose: (id: string) => send({ action: "exchange" },id), back, submit, resend };
}
