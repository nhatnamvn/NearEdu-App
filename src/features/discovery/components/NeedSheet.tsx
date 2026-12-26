import { useMockServices } from "@/config/environment";
import { makeStyles, useColors } from "@/shared/theme/ThemeProvider";
import { useRef, useState } from "react";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Keyboard, Pressable, StyleSheet, Text, View } from "react-native";
import { BottomSheet, Button, Input } from "@/shared/components";
import { radius, spacing, typography } from "@/shared/theme";
import { examples } from "../utils/needs";

export function NeedSheet({ initial = "", submit, close }: {
  initial?: string; submit: (need: string) => void; close: () => void;
}) {
  const s = useStyles();
  const colors = useColors();
  const [text, change] = useState(initial);
  const sending = useRef(false);
  function send() {
    if (sending.current || !text.trim()) return;
    sending.current = true;
    Keyboard.dismiss();
    submit(text.trim());
  }
  return <BottomSheet visible title="Tìm với AI" onClose={close}
    footer={<Button title="Tìm gia sư phù hợp" size="lg" onPress={send} disabled={!text.trim()}
      leadingIcon={<Ionicons name="sparkles" size={18} color={colors.white} />} />}>
    <Input multiline textAlignVertical="top" value={text} onChangeText={change} style={s.input}
      label="Bạn muốn học gì?" placeholder="Mô tả môn học, thời gian và học phí mong muốn…" />
    <Text style={s.note}>Tìm trong khu vực và bộ lọc hiện tại.{useMockServices() ? " Gợi ý được mô phỏng theo các ví dụ dưới đây." : ""}</Text>
    <View style={s.samples}>
      <Text style={s.title}>Thử một nhu cầu mẫu</Text>
      {examples.map(sample => <Pressable accessibilityRole="button" style={s.example} key={sample}
        onPress={() => { change(sample); Keyboard.dismiss(); }}>
        <Ionicons name="sparkles-outline" size={16} color={colors.aiAccent} />
        <Text style={s.text}>{sample}</Text>
      </Pressable>)}
    </View>
  </BottomSheet>;
}

const useStyles = makeStyles(colors => StyleSheet.create({
  input: { minHeight: 100, maxHeight: 150, paddingTop: spacing.smPlus },
  samples: { gap: spacing.sm },
  note: { fontSize: typography.fontSize.sm, color: colors.textSecondary },
  title: { fontSize: typography.fontSize.sm, color: colors.text, fontWeight: "600" },
  example: { flexDirection: "row", alignItems: "center", gap: spacing.sm, padding: spacing.smPlus,
    backgroundColor: colors.skyWash, borderRadius: radius.lg, minHeight: 44 },
  text: { flex: 1, fontSize: typography.fontSize.sm, color: colors.navy, lineHeight: 20 },
}));
