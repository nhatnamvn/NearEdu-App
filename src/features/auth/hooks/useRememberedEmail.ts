import * as storage from "expo-secure-store";
import { useEffect, useRef, useState } from "react";
import { useToast } from "@/shared/components";
import { emailError } from "../utils/validation";

const emailKey = "nearedu.login.email";

export function useRememberedEmail() {
  const { showToast } = useToast();
  const [email, setEmail] = useState("");
  const [rememberEmail, setRememberEmail] = useState(false);
  const edited = useRef(false);
  const pending = useRef(Promise.resolve());

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        if (!(await storage.isAvailableAsync())) return;
        const saved = await storage.getItemAsync(emailKey);
        if (active && !edited.current && saved && !emailError(saved)) {
          setEmail(saved.trim());
          setRememberEmail(true);
        }
      } catch {
        if (active) showToast({ type: "warning", title: "Không thể đọc email đã ghi nhớ." });
      }
    }
    void load();
    return () => { active = false; };
  }, [showToast]);

  // A quick uncheck followed by a new login must finish deleting before saving.
  function persist(value: string | null) {
    pending.current = pending.current.then(async () => {
      try {
        if (value === null && !(await storage.isAvailableAsync())) return;
        if (value === null) await storage.deleteItemAsync(emailKey);
        else await storage.setItemAsync(emailKey, value);
      } catch {
        showToast({ type: "warning", title: value === null
          ? "Không thể xóa email đã ghi nhớ."
          : "Không thể ghi nhớ email trên thiết bị này." });
      }
    });
    return pending.current;
  }

  function changeEmail(value: string) {
    edited.current = true;
    setEmail(value);
  }

  function toggleRememberEmail(checked: boolean) {
    edited.current = true;
    setRememberEmail(checked);
    if (!checked) void persist(null);
  }

  return {
    email, setEmail: changeEmail, rememberEmail, toggleRememberEmail,
    saveAfterLogin: () => persist(rememberEmail ? email.trim() : null),
  };
}
