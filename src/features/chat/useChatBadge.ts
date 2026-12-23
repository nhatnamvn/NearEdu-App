import { useEffect, useState } from "react";
import { usePathname } from "expo-router";
import { useServices } from "@/features/auth/providers/AuthProvider";
import type { ActiveMode } from "@/shared/navigation/types";
import { badge } from "./chat";

export function useChatBadge(mode: ActiveMode) {
  const { chat } = useServices();
  const path = usePathname();
  const [count, setCount] = useState(0);
  // Layout focus can precede registration of the nested tab navigator on role changes.
  useEffect(() => {
    if (path !== "/" + mode && !path.startsWith("/" + mode + "/")) return;
    let active = true;
    void chat.listSaved({ mode, limit:1 }).then(r => {
      if (active && r.ok) setCount(r.data.totalUnread);
    }).catch(() => {});
    return () => { active = false; };
  }, [chat,mode,path]);
  return badge(count);
}
