import { makeStyles, useColors } from "@/shared/theme/ThemeProvider";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useState } from "react";
import { Image, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button, IconButton } from "@/shared/components";
import { radius, spacing, typography } from "@/shared/theme";
import { maxImages } from "@/services/evidence";
import type { useEvidencePicker } from "./useEvidencePicker";

type Props = { picker: ReturnType<typeof useEvidencePicker>; required: boolean; disabled: boolean };

export function EvidencePicker({ picker, required, disabled }: Props) {
  const s = useStyles();
  const colors = useColors();
  const [preview, show] = useState<string>();
  const close = () => show(undefined);
  const { images, busy, pick, error, blocked } = picker;
  const full = disabled || busy || images.length >= maxImages;
  return <View style={s.group}>
    <Text style={s.title}>2. Minh chứng ({images.length}/{maxImages}){required && " *"}</Text>
    <View style={s.row}>
      <Button title="Chụp ảnh" variant="outline" style={s.action} disabled={full} onPress={() => void pick("camera")}
        leadingIcon={<Ionicons name="camera-outline" size={19} color={colors.primary} />} />
      <Button title="Chọn từ thư viện" variant="outline" style={s.action} disabled={full} onPress={() => void pick("library")}
        leadingIcon={<Ionicons name="images-outline" size={18} color={colors.primary} />} />
    </View>
    {!!images.length && <View style={s.photos}>
      {images.map(({ localUri }, i) => <View key={localUri} style={s.photo}>
        <Pressable accessibilityRole="button" accessibilityLabel={"Xem ảnh " + (i+1)} onPress={() => show(localUri)}>
          <Image source={{ uri: localUri }} style={s.image} />
        </Pressable>
        <Pressable style={s.remove} hitSlop={7} disabled={disabled || busy} accessibilityRole="button"
          accessibilityLabel={"Xóa ảnh " + (i+1)} onPress={() => picker.remove(i)}>
          <Ionicons name="close" size={17} color={colors.white} />
        </Pressable>
      </View>)}
    </View>}
    <Text style={s.note}>{required ? "Cần ít nhất một ảnh tại điểm hẹn." : "Có thể thêm ảnh để giải thích rõ sự cố."} Tránh chụp thông tin riêng tư.</Text>
    {!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
    {blocked && <Button variant="ghost" title="Mở cài đặt" onPress={picker.settings} />}
    {!!preview && <Modal visible onRequestClose={close} animationType="fade">
      <SafeAreaView style={s.preview}>
        <IconButton accessibilityLabel="Đóng ảnh" icon={<Ionicons name="close" size={26} color={colors.white} />} onPress={close} />
        <Image resizeMode="contain" source={{ uri: preview }} style={s.large} />
      </SafeAreaView>
    </Modal>}
  </View>;
}

const useStyles = makeStyles(colors => StyleSheet.create({
  group: { gap: spacing.smPlus },
  title: { fontSize: typography.fontSize.md, color: colors.text, fontWeight: "700" },
  row: { flexDirection: "row", gap: spacing.sm },
  action: { flex: 1, paddingHorizontal: spacing.xs },
  photos: { flexDirection: "row", flexWrap: "wrap", gap: spacing.smPlus },
  photo: { padding: spacing.xs },
  image: { width: 76, height: 76, borderRadius: radius.lg, backgroundColor: colors.border },
  remove: { position: "absolute", right: 0, top: 0, borderRadius: radius.full, backgroundColor: colors.shadow, padding: spacing.xs },
  note: { fontSize: typography.fontSize.sm, color: colors.textSecondary, lineHeight: 19 },
  error: { color: colors.errorDark },
  preview: { flex: 1, backgroundColor: colors.black, alignItems: "flex-end" },
  large: { width: "100%", flex: 1 },
}));
