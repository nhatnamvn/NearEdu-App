import { useEffect,useLayoutEffect,useState } from "react";
import { AppState } from "react-native";
import { router,useRootNavigationState } from "expo-router";
import { useAuth,useServices } from "@/features/auth/providers/AuthProvider";
import { ConfirmDialog, useToast } from "@/shared/components";
import { useActiveMode } from "@/shared/providers/ActiveModeProvider";
import { listen,syncDevice } from "./device";
import { createReminderOpen } from "./reminderOpen";
import { syncIntent } from "./reminders";
import { subscribe } from "./events";
import { sessionRoute } from "./navigation";

export function NotificationRuntime({ready}:{ready:boolean}) {
  const api=useServices();
  const {status}=useAuth();
  const {mode}=useActiveMode();
  const {showToast}=useToast();
  const nav=useRootNavigationState()?.key;
  const [attempt, setAttempt] = useState<number | null>(null);
  const [opener] = useState(() => createReminderOpen(api, {
    prompt: setAttempt,
    navigate: (role, id) => router.push(sessionRoute(role, id)),
    notice: reason => showToast({ type: "info", title: reason === "denied"
      ? "Tài khoản hoặc vai trò hiện tại không có quyền mở buổi học này."
      : "Lời nhắc không còn phù hợp với lịch hiện tại." }),
  }));
  useLayoutEffect(() => opener.bind({ signedIn: status === "signedIn", mode, ready: !!nav && ready }),
    [opener, status, mode, nav, ready]);
  useEffect(() => listen(opener.receive), [opener]);
  useEffect(()=>{
    const intent=syncIntent(status);
    if (intent==="wait") return;
    let live=true;
    const refresh=()=>void syncDevice(intent==="clear"?undefined:api,()=>live);
    // Routing may be suspended during Tutor setup. The account is still active.
    refresh();
    const stop=subscribe(op=>{
      if (intent==="sync" && /^(attendance|booking|session|appeal)\./.test(op)) refresh();
    });
    const sub=AppState.addEventListener("change",s=>{if(s==="active") refresh();});
    return ()=>{live=false;stop();sub.remove();};
  },[status,api]);
  if (attempt === null || !ready) return null;
  return <ConfirmDialog visible title="Chưa thể tải lịch"
    message="Không thể kiểm tra lời nhắc lúc này. Bạn có muốn thử lại không?"
    confirmLabel="Thử lại" cancelLabel="Bỏ qua"
    onConfirm={() => opener.decide(attempt, true)}
    onCancel={() => opener.decide(attempt, false)} />;
}
