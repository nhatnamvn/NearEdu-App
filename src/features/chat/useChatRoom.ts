import { useCallback, useRef, useState } from "react";
import { useFocusEffect } from "expo-router";
import { useServices } from "@/features/auth/providers/AuthProvider";
import { requestId } from "@/features/auth/utils/validation";
import { runOnce } from "@/features/auth/utils/runOnce";
import { profileError } from "@/features/profile/useCurrentProfile";
import { requestGate } from "@/features/schedule/utils/schedule";
import { useActiveMode } from "@/shared/providers/ActiveModeProvider";
import type { ChatContext, Conversation, Message } from "@/types/domain";
import type { ServiceError } from "@/types/common";
import { afterSend, distinct, type Entry } from "./chat";

type Room = { context: ChatContext; id?: string; items: Message[]; cursor?: string | null };
const network = "Không kết nối được. Vui lòng thử lại.";
const failure = (e: ServiceError) => e.code === "NOT_FOUND" ? "Không tìm thấy cuộc trò chuyện." :
  profileError(e,"Không thể tải cuộc trò chuyện.");

export function useChatRoom(entry: Entry) {
  const { chat } = useServices();
  const { mode } = useActiveMode();
  const [room,setRoom] = useState<Room>();
  const [choices,setChoices] = useState<Conversation[]>();
  const [error,setError] = useState("");
  const [warning,setWarning] = useState("");
  const [loading,setLoading] = useState(true);
  const [older,setOlder] = useState(false);
  const [sending,setSending] = useState(false);
  const [draft,setDraft] = useState("");
  const [sendError,setSendError] = useState("");
  const [sent,setSent] = useState(0);
  const selected = useRef("conversationId" in entry ? entry.conversationId : undefined);
  const history = useRef<Message[]>([]);
  const [gate] = useState(requestGate);
  const active = useRef(false);
  const write = useRef(false);
  const paging = useRef(false);
  const retry = useRef<{text:string;requestId:string} | null>(null);

  const refresh = useCallback(async () => {
    const current = gate.start();
    setLoading(true);
    setWarning("");
    setError("");
    setChoices(undefined);
    function fail(e: ServiceError) {
      if (!e.retryable) { setRoom(undefined); history.current = []; }
      setError(failure(e));
    }
    try {
      let id = selected.current;
      if (!id && !("conversationId" in entry)) {
        const result = await chat.resolve(entry);
        if (!current()) return;
        if (!result.ok) return fail(result.error);
        const { context,matches } = result.data;
        if (matches.length > 1) { setChoices(matches); return; }
        if (!matches.length) { setRoom({context,items:[]}); return; }
        id = selected.current = matches[0].id;
      }
      if (!id) return;
      const [details,lines] = await Promise.all([chat.getConversation(id,mode),
        chat.listMessages(id,{newestFirst:true,limit:Math.max(20,history.current.length)})]);
      if (!current()) return;
      if (!details.ok) return fail(details.error);
      if (!lines.ok) return fail(lines.error);
      const items = distinct([...lines.data.items,...history.current]);
      history.current = items;
      setRoom({ id,context:details.data,items,cursor:lines.data.nextCursor });
      if (details.data.unreadCount && lines.data.items.length && active.current) {
        const read = await chat.markRead({requestId:requestId(),conversationId:id,throughMessageId:lines.data.items[0].id});
        if (current() && !read.ok) setWarning("Chưa cập nhật được trạng thái đã đọc.");
      }
    } catch {
      if (current()) setError(network);
    } finally {
      if (current()) setLoading(false);
    }
  },[chat,mode,entry,gate]);

  useFocusEffect(useCallback(() => {
    active.current = true;
    void refresh();
    return () => { active.current = false; gate.invalidate(); };
  },[gate,refresh]));

  function more() {
    if (!room?.id || !room.cursor || loading || warning || !active.current) return;
    const {id,cursor} = room;
    void runOnce(paging,async () => {
      const current = gate.start();
      setOlder(true);
      try {
        const r = await chat.listMessages(id,{cursor,limit:20,newestFirst:true});
        if (!current()) return;
        if (!r.ok) { setWarning(failure(r.error)); return; }
        history.current = distinct([...history.current,...r.data.items]);
        setRoom(old => old && {...old,items:history.current,cursor:r.data.nextCursor});
      } catch {
        if (current()) setWarning(network);
      } finally { setOlder(false); }
    });
  }

  function send() {
    if (!room || !draft.trim() || !active.current || loading) return;
    const expectedUserId = room.context.participants[mode === "learner" ? 0 : 1].userId;
    void runOnce(write,async () => {
      setSending(true);
      setSendError("");
      try {
        if (retry.current?.text !== draft) retry.current = {text:draft,requestId:requestId()};
        const input = {...retry.current,expectedUserId};
        const id = selected.current;
        const result = await chat.sendText(id ? {...input,conversationId:id} : {...input,...(
          "conversationId" in entry ? entry : {target:entry})});
        if (!active.current) return;
        if (!result.ok) {
          setSendError(profileError(result.error,"Chưa gửi được tin nhắn. Nhấn gửi để thử lại."));
          return;
        }
        const message = result.data;
        selected.current = message.conversationId;
        retry.current = null;
        history.current = distinct([message,...history.current]);
        setRoom(old => old && {...old,id:message.conversationId,items:history.current});
        setDraft(text => afterSend(text,draft));
        setSent(n=>n+1);
      } catch {
        if (active.current) setSendError(network);
      } finally { setSending(false); }
    });
  }
  return { mode,room,choices,error,warning,loading,older,sending,draft,sendError,sent,refresh,more,send,
    choose:(id:string)=>{selected.current=id; void refresh();},
    change:(value:string)=>{setDraft(value);setSendError("");} };
}
