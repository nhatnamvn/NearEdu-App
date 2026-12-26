import { useState } from "react";
import { useAuth, useServices } from "../providers/AuthProvider";
import { emailError, loginError, required } from "../utils/validation";
import { useForm } from "./useForm";
import { useRememberedEmail } from "./useRememberedEmail";

export function useLogin() {
  const { auth } = useServices();
  const { establish } = useAuth();
  const form = useForm();
  const { email, setEmail, rememberEmail, toggleRememberEmail, saveAfterLogin } = useRememberedEmail();
  const [password,setPassword] = useState("");
  function submit() {
    if (!form.validate({ email: emailError(email), password: required(password) })) return;
    return form.run(async () => {
      const error = await establish(async () => {
        const result = await auth.login({ email: email.trim(), password });
        if (!result.ok) return result;
        await saveAfterLogin();
        return { ok: true, data: result.data.activeMode ?? "learner" };
      });
      if (error) form.setErrors({ password: loginError(error) });
    });
  }
  return { ...form, email, setEmail, rememberEmail, toggleRememberEmail, password, setPassword, submit };
}
