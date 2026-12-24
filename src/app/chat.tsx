import { useLocalSearchParams, router } from "expo-router";
import { useMemo } from "react";
import { entryFrom } from "@/features/chat/chat";
import ChatRoomScreen from "@/features/chat/ChatRoomScreen";
import { Button, EmptyState, ScreenContainer } from "@/shared/components";
import { useActiveMode } from "@/shared/providers/ActiveModeProvider";

export default function ChatRoute() {
  const {mode} = useActiveMode();
  const {conversationId,tutorId,bookingId} = useLocalSearchParams();
  const entry = useMemo(()=>entryFrom({conversationId,tutorId,bookingId}),[conversationId,tutorId,bookingId]);
  if (!entry) return <ScreenContainer><EmptyState title="Không tìm thấy cuộc trò chuyện."
    action={<Button title="Quay lại" onPress={()=>router.replace(mode==="learner" ? "/learner/messages" : "/tutor/messages")} />} />
  </ScreenContainer>;
  return <ChatRoomScreen entry={entry} key={mode+JSON.stringify(entry)} />;
}
