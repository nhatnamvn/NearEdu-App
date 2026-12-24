import { useState } from "react";
import { useToast } from "@/shared/components";
import type { OtpChallenge } from "@/types/domain";
import { useServices } from "../providers/AuthProvider";
import { confirmation, otpError, phoneError, phoneNumber, requestId, required } from "../utils/validation";
import { useChallengeTime, useForm } from "./useForm";

export function useForgotPassword(done: () => void) {
  const { auth } = useServices();
  const { showToast } = useToast();
  const form = useForm();
  const [phone,setPhone] = useState("");
  const [challenge,setChallenge] = useState<OtpChallenge>();
  const [otp,setOtp] = useState("");
  const [proof,setProof] = useState<string>();
  const [password,setPassword] = useState("");
  const [confirm,setConfirm] = useState("");
  const [sending,setSending] = useState(false);
  const time = useChallengeTime(challenge);
  function editPhone(text: string) {
    setPhone(text);
    setChallenge(undefined);
    setProof(undefined);
    setOtp("");
    form.setErrors({});
  }

  function send() {
    if (time.seconds || !form.validate({ phone: phoneError(phone) })) return;
    return form.run(async () => {
      setSending(true);
      try {
        const result = challenge && !proof
          ? await auth.resendOtp({ requestId: requestId(), challengeId: challenge.id })
          : await auth.forgotPassword({ requestId: requestId(), phone: phoneNumber(phone) });
        if (!result.ok) { form.setErrors({ phone: result.error.message }); return; }
        setChallenge(result.data);
        setProof(undefined);
        setOtp("");
        showToast({ type: "success", title: "Đã gửi mã xác nhận." });
      } finally { setSending(false); }
    });
  }

  function submit() {
    if (!form.validate({ phone: phoneError(phone) ?? (!challenge ? "Hãy gửi mã xác nhận trước." : undefined),
      otp: time.expired ? "Mã đã hết hạn. Vui lòng gửi lại." : otpError(otp),
      password: required(password), confirm: confirmation(password,confirm) }) || !challenge) return;
    return form.run(async () => {
      if (challenge.purpose !== "password_reset") throw new Error("Unexpected challenge");
      let resetProof = proof;
      if (!resetProof) {
        const result = await auth.verifyOtp({ requestId: requestId(), challengeId: challenge.id, otp });
        if (!result.ok) { form.setErrors({ otp: result.error.message }); return; }
        if (result.data.purpose !== "password_reset" || result.data.challengeId !== challenge.id ||
          !result.data.resetProof) throw new Error("Missing reset proof");
        resetProof = result.data.resetProof;
        setProof(resetProof);
      }
      const result = await auth.resetPassword({ requestId: requestId(), challengeId: challenge.id, resetProof, newPassword: password });
      if (!result.ok) { form.setErrors({ form: result.error.message }); return; }
      setProof(undefined);
      setChallenge(undefined);
      setOtp("");
      setPassword("");
      setConfirm("");
      showToast({ type: "success", title: "Đổi mật khẩu thành công." });
      done();
    });
  }
  return { ...form, phone, editPhone, otp, setOtp, verified: !!proof, password, setPassword, confirm,
    setConfirm, challenge, time, sending, send, submit };
}
