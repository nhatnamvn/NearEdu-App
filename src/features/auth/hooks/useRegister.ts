import { useCallback, useState } from "react";
import { router, useFocusEffect } from "expo-router";
import type { ActiveMode } from "@/shared/navigation/types";
import { useAuth, useServices } from "../providers/AuthProvider";
import { confirmation, emailError, maskedPhone, phoneError, phoneNumber, requestId, required } from "../utils/validation";
import { useForm } from "./useForm";

export function useRegister() {
  const form = useForm();
  const { auth } = useServices();
  const { setRegistration } = useAuth();
  useFocusEffect(useCallback(() => { setRegistration(undefined); }, [setRegistration]));
  const [mode,select] = useState<ActiveMode>("learner");
  const [values,set] = useState({ fullName: "", email: "", phone: "", password: "", confirm: "" });
  const bind = (key: keyof typeof values) => ({
    ...form.bind(key), value: values[key], onChangeText: (text: string) => set(prev => ({ ...prev,[key]: text })),
  });
  function submit() {
    const { fullName,email,phone,password,confirm } = values;
    if (!form.validate({ fullName: required(fullName), email: emailError(email), phone: phoneError(phone),
      password: required(password), confirm: confirmation(password,confirm) })) return;
    return form.run(async () => {
      const result = await auth.register({ requestId: requestId(), initialMode: mode, fullName: fullName.trim(),
        email: email.trim(), phone: phoneNumber(phone), password });
      if (!result.ok) {
        const { message,fieldErrors } = result.error;
        if (fieldErrors) form.validate(Object.fromEntries(Object.entries(fieldErrors).map(([k,v]) => [k,v[0]])));
        else if (result.error.code === "VALIDATION_ERROR" && /email|điện thoại/i.test(message)) {
          form.validate({ [/email/i.test(message) ? "email" : "phone"]: message });
        } else form.setErrors({ form: message });
        return;
      }
      set(prev => ({ ...prev, password: "", confirm: "" }));
      setRegistration({ challenge: result.data, initialMode: mode, maskedPhone: maskedPhone(phoneNumber(phone)) });
      router.push("/verify-otp");
    });
  }
  return { ...form,mode,select,bind,submit };
}
