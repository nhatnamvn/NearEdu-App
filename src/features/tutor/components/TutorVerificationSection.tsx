import { useColors } from "@/shared/theme/ThemeProvider";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useState } from "react";
import { Image, Keyboard, StyleSheet, Text, View } from "react-native";
import { Badge, Button, Card, IconButton } from "@/shared/components";
import { usePhotoPicker } from "@/shared/hooks/usePhotoPicker";
import { radius } from "@/shared/theme";
import type { TutorVerification, VerificationPhoto } from "@/types/domain";
import { selectPhoto } from "../utils/setup";
import { useSetupStyles } from "./setupStyles";

type Props = {
  current?: TutorVerification | null;
  photo?: VerificationPhoto;
  picker: ReturnType<typeof usePhotoPicker>;
  change: (photo?: VerificationPhoto) => void;
};

export function TutorVerificationSection({ current, photo, picker, change }: Props) {
  const s = useSetupStyles();
  const colors = useColors();
  const [kind, choose] = useState<VerificationPhoto["kind"]>("student_card");
  async function pick(source: VerificationPhoto["source"]) {
    Keyboard.dismiss();
    const result = await picker.pick(source, 1);
    if (result?.length) change(selectPhoto(photo, { ...result[0], kind }));
  }
  const savedUri = current?.documents?.[0]?.authorizedUri || current?.documents?.[0]?.localUri;
  return <Card style={s.card}>
    <Text style={s.title}>Thẻ sinh viên / Bằng cấp</Text>
    {current?.status === "approved" ? <>
      <View style={s.row}><Badge variant="success" label="Đã xác minh tích xanh" /></View>
      {!!savedUri && <View style={s.row}>
        <Image accessibilityLabel="Ảnh minh chứng đã duyệt" source={{ uri: savedUri }} style={u.preview} />
        <Text style={[s.note, s.fill]}>Ảnh đã được quản trị viên duyệt (chỉ bạn và quản trị viên xem được).</Text>
      </View>}
    </> :
      current?.status === "pending" ? <>
        <Text style={s.warning}>Đã gửi minh chứng · Đang chờ Admin duyệt tích xanh</Text>
        {!!savedUri && <View style={s.row}>
          <Image accessibilityLabel="Ảnh minh chứng đã gửi" source={{ uri: savedUri }} style={u.preview} />
          <Text style={[s.note, s.fill]}>Ảnh bạn đã gửi lên hệ thống. Bạn sẽ nhận thông báo khi được duyệt.</Text>
        </View>}
      </> : <>
        {current?.status === "rejected" && <>
          <Text style={s.error}>Chưa được duyệt. {current.rejectionReason} Bạn có thể gửi lại.</Text>
          {!!savedUri && !photo && <View style={s.row}>
            <Image accessibilityLabel="Ảnh minh chứng trước đó" source={{ uri: savedUri }} style={u.preview} />
            <Text style={[s.note, s.fill]}>Ảnh lần gửi trước (bị từ chối).</Text>
          </View>}
        </>}
        <Text style={s.note}>Không bắt buộc. Ảnh chỉ dùng để xét duyệt tích xanh và không hiển thị với học viên.</Text>
        <View style={s.wrap}>
          {(["student_card","degree"] as const).map(type => <Button key={type} size="sm" style={s.compact}
            disabled={picker.busy} variant={kind === type ? "primary" : "outline"}
            title={type === "student_card" ? "Thẻ sinh viên" : "Bằng cấp"} onPress={() => {
              if (type !== kind) { choose(type); change(undefined); picker.setError(""); }
            }} />)}
        </View>
        {photo && <View style={s.row}>
          <Image accessibilityLabel="Ảnh xác minh đã chọn" source={{ uri: photo.localUri }} style={u.preview} />
          <Text style={[s.note,s.fill]}>Chọn ảnh khác để thay thế.</Text>
          <IconButton accessibilityLabel="Xóa ảnh xác minh" disabled={picker.busy} onPress={() => {
            change(undefined); picker.setError("");
          }} icon={<Ionicons name="close-circle-outline" size={25} color={colors.errorDark} />} />
        </View>}
        <View style={s.wrap}>
          {(["camera","library"] as const).map(src => <Button key={src} size="sm" style={s.compact}
            variant="outline" disabled={picker.busy} title={src === "camera" ? "Chụp ảnh" : "Tải ảnh"}
            leadingIcon={<Ionicons name={src === "camera" ? "camera-outline" : "image-outline"} size={19} color={colors.primary} />}
            onPress={() => pick(src)} />)}
        </View>
        {!!picker.error && <Text style={s.error}>{picker.error}</Text>}
        {picker.blocked && <Button title="Mở cài đặt" variant="ghost" onPress={picker.settings} />}
      </>}
  </Card>;
}
const u = StyleSheet.create({ preview: { width: 98, height: 72, borderRadius: radius.md, resizeMode: "contain" } });
