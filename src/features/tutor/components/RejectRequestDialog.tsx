import { useColors } from "@/shared/theme/ThemeProvider";
import { useState } from "react";
import { Keyboard, Text, View } from "react-native";
import { BottomSheet, Button, Input } from "@/shared/components";
import { spacing } from "@/shared/theme";
import type { TeachingRequest } from "@/types/domain";
import { timeRange } from "../utils/tutorDetail";
import { lessonDate } from "@/features/booking/utils/booking";

type Props = { row: TeachingRequest; busy: boolean; close: () => void; confirm: (reason: string) => void };

export function RejectRequestDialog({row, busy, close, confirm}: Props) {
  const colors = useColors();
  const [reason,setReason] = useState("");
  const [invalid,setInvalid] = useState(false);
  function send() {
    if (!reason.trim()) return setInvalid(true);
    Keyboard.dismiss();
    confirm(reason.trim());
  }
  return <BottomSheet visible title="Từ chối yêu cầu dạy" onClose={close}
    footer={<View style={{ flexDirection:"row", gap:spacing.sm }}>
      <Button style={{flex:1}} title="Quay lại" variant="outline" disabled={busy} onPress={close} />
      <Button style={{flex:1}} title="Từ chối" variant="danger" loading={busy} onPress={send} />
    </View>}>
    <Text style={{color:colors.text}}>{row.subjectName} · {row.learner.displayName}{"\n"}{timeRange(row)} · {lessonDate(row.startAt)}</Text>
    <Input label="Lý do từ chối" value={reason} multiline textAlignVertical="top" readOnly={busy}
      placeholder="Nhập lý do ngắn gọn để học viên biết" style={{ minHeight:70 }}
      error={invalid ? "Vui lòng nhập lý do từ chối." : undefined}
      onChangeText={value => { setReason(value); setInvalid(false); }} />
  </BottomSheet>;
}
