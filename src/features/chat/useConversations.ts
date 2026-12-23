import { useCallback, useRef, useState } from "react";
import { useFocusEffect } from "expo-router";
import { useServices } from "@/features/auth/providers/AuthProvider";
import { profileError } from "@/features/profile/useCurrentProfile";
import { requestGate } from "@/features/schedule/utils/schedule";
import { useActiveMode } from "@/shared/providers/ActiveModeProvider";
import type { Conversation } from "@/types/domain";
import { distinct } from "./chat";

export function useConversations() {
  const { mode } = useActiveMode();
  const { chat } = useServices();
  const [query,setQuery] = useState("");
  const [items,setItems] = useState<Conversation[]>([]);
  const [error,setError] = useState("");
  const [loading,setLoading] = useState<"first"|"refresh"|"more"|"">("first");
  const [gate] = useState(requestGate);
  const cursor = useRef<string | null>(null);
  const busy = useRef(false);
  const read = useCallback(async (kind: "first"|"refresh"|"more") => {
    if (kind === "more" && (busy.current || !cursor.current)) return;
    const current = gate.start();
    busy.current = true;
    setLoading(kind);
    setError("");
    const fallback = "Không tải được hội thoại. Vui lòng thử lại.";
    try {
      const result = await chat.listSaved({mode, query:query.trim(), limit:12,
        cursor:kind === "more" ? cursor.current ?? undefined : undefined});
      if (!current()) return;
      if (!result.ok) {
        if (!result.error.retryable) setItems([]);
        setError(profileError(result.error,fallback));
        return;
      }
      cursor.current = result.data.nextCursor;
      setItems(old => distinct([...(kind === "more" ? old : []),...result.data.items]));
    } catch {
      if (current()) setError(fallback);
    } finally {
      if (current()) { busy.current = false; setLoading(""); }
    }
  },[chat,gate,mode,query]);

  useFocusEffect(useCallback(() => {
    const timer = setTimeout(() => void read("first"),query ? 280 : 0);
    return () => { clearTimeout(timer); gate.invalidate(); busy.current = false; };
  },[gate,query,read]));
  function search(text: string) {
    if (text === query) return;
    gate.invalidate();
    cursor.current = null;
    setQuery(text);
    setItems([]);
    setError("");
    setLoading("first");
  }
  return {mode,query,search,items,loading,error,refresh:()=>read("refresh"),more:()=>!error && read("more")};
}
