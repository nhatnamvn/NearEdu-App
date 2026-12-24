import { useState } from "react";
import { useAuth, useServices } from "../providers/AuthProvider";
import { otpError, requestId } from "../utils/validation";
import { useChallengeTime, useForm } from "./useForm";

export function useVerifyOtp() {
  const { auth } = useServices();
  const { establish, registration, setRegistration } = useAuth();
  const [otp,setOtp] = useState("");
  const time = useChallengeTime(registration?.challenge);
  const form = useForm();

  function resend() {
    if (!registration || time.seconds) return;
    return form.run(async () => {
      const result = await auth.resendOtp({ requestId: requestId(), challengeId: registration.challenge.id });
      if (!result.ok) { form.setErrors({ otp: result.error.message }); return; }
      setOtp("");
      setRegistration({ ...registration, challenge: result.data });
    });
  }
  function submit() {
    if (!registration || time.expired || !form.validate({ otp: otpError(otp) })) return;
    return form.run(async () => {
      const error = await establish(async () => {
        const result = await auth.verifyOtp({ requestId: requestId(), challengeId: registration.challenge.id, otp });
        if (!result.ok) return result;
        if (result.data.purpose !== "registration" || !result.data.session) throw new Error("Unexpected challenge");
        return { ok: true, data: registration.initialMode };
      });
      if (error) form.setErrors({ otp: error.message });
    });
  }
  return { ...form, registration, setRegistration, otp, setOtp, time, resend, submit };
}
