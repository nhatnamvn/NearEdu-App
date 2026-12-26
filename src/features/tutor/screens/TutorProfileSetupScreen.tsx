import { makeStyles, useColors } from "@/shared/theme/ThemeProvider";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState, type ComponentRef } from "react";
import { Keyboard, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { Button, Card, Checkbox, ConfirmDialog, ErrorState, Header, Input, Loading, ScreenContainer } from "@/shared/components";
import { radius, spacing } from "@/shared/theme";
import { Subjects } from "@/features/discovery/components/FilterSheet";
import { useTutorSetup } from "../hooks/useTutorSetup";
import { displayFee } from "../utils/setup";
import { TutorTeachingLocation } from "../components/TutorTeachingLocation";
import { WeeklyAvailabilityEditor } from "../components/WeeklyAvailabilityEditor";
import { TutorVerificationSection } from "../components/TutorVerificationSection";
import { useSetupStyles } from "../components/setupStyles";

export default function TutorProfileSetupScreen() {
  const s = useSetupStyles();
  const u = useExtraStyles();
  const colors = useColors();
  const { section: sectionParam } = useLocalSearchParams<{ section?: string }>();
  const form = useTutorSetup(sectionParam);
  const { data, draft, change, errors, editing, section, busy } = form;
  const showProfile = section === "all" || section === "profile";
  const showAvailability = section === "all" || section === "availability";
  const showVerification = section === "all" || section === "verification";
  const verStatus = data?.verification?.status;
  const verificationLocked = section === "verification" && (verStatus === "approved" || verStatus === "pending");
  const screenTitle = !editing
    ? "Thiết lập Hồ sơ Gia sư"
    : section === "profile"
      ? "Hồ sơ giảng dạy"
      : section === "availability"
        ? "Lịch rảnh hàng tuần"
        : section === "verification"
          ? "Minh chứng"
          : "Chỉnh sửa hồ sơ gia sư";
  const submitLabel = !editing
    ? "Lưu & Kích hoạt Chế độ Gia sư"
    : section === "availability"
      ? "Lưu lịch rảnh"
      : section === "verification"
        ? "Gửi minh chứng"
        : "Lưu hồ sơ";
  const ref = useRef<ComponentRef<typeof ScrollView>>(null);
  const positions = useRef<Record<string, number>>({});
  const [height, setHeight] = useState<number>();
  const [typingFee, setTypingFee] = useState(false);
  const focus = useRef("");
  const remember = (key: string) => ({ onLayout: (e: import("react-native").LayoutChangeEvent) => {
    positions.current[key] = e.nativeEvent.layout.y;
  } });
  function reveal(field: string) {
    focus.current = field;
    const section = ["school","major","bio","fee"].includes(field) ? "intro" : field;
    const offset = section === "intro" ? positions.current[field] ?? 0 : 0;
    const y = Math.max(0, (positions.current[section] ?? 0) + offset - spacing.md);
    requestAnimationFrame(() => ref.current?.scrollTo({ y, animated: false }));
  }
  useEffect(() => {
    if (Platform.OS !== "android") return;
    const show = Keyboard.addListener("keyboardDidShow", e => setHeight(e.endCoordinates.screenY));
    const hide = Keyboard.addListener("keyboardDidHide", () => setHeight(undefined));
    return () => { show.remove(); hide.remove(); };
  }, []);
  function bind(key: "school" | "major" | "bio") {
    return { value: draft?.[key], fieldStyle: s.field, error: errors[key],
      onFocus: () => reveal(key), onChangeText: (text: string) => change({ [key]: text }) };
  }

  return <KeyboardAvoidingView style={[s.fill, {maxHeight:height}]} behavior={Platform.OS === "ios" ? "padding" : undefined}>
    <Header mode="tutor" style={u.header} title={screenTitle} onBack={form.back} />
    <ScreenContainer padding={0} edges={["left","right","bottom"]}>
      {form.failure ? <ErrorState variant="fullscreen" title="Không thể mở hồ sơ" description={form.failure} onRetry={form.reload} /> :
        !draft || !data ? <Loading label="Đang tải hồ sơ…" /> : <>
        <ScrollView ref={ref} keyboardShouldPersistTaps="handled" contentContainerStyle={s.content}
          onLayout={() => { if (Keyboard.isVisible() && focus.current) reveal(focus.current); }}>
          <View pointerEvents={busy ? "none" : "auto"} style={u.stack}>
            {showProfile && <>
              <View style={[s.row,u.info]}>
                <Ionicons name="information-circle-outline" size={21} color={colors.primaryDark} />
                <Text style={[s.fill,s.note,u.blue]}>Tên, ảnh đại diện và số điện thoại được lấy từ tài khoản hiện tại của bạn.</Text>
              </View>
              <Card style={s.card} {...remember("intro")}>
                <Text style={s.title}>Giới thiệu &amp; Học phí</Text>
                <View {...remember("school")}><Input {...bind("school")} label="Trường đại học" placeholder="Nhập tên trường"
                  style={s.input} autoCapitalize="words" /></View>
                <View {...remember("major")}><Input {...bind("major")} label="Ngành học" placeholder="Nhập chuyên ngành" style={s.input} /></View>
                <View {...remember("bio")}><Input {...bind("bio")} label="Giới thiệu & kinh nghiệm" multiline
                  textAlignVertical="top" placeholder="Chia sẻ kinh nghiệm và phương pháp giảng dạy của bạn…"
                  style={[s.input,u.bio]} /></View>
                <View {...remember("fee")}><Input label="Học phí / 1 giờ (VNĐ)" placeholder="Nhập học phí" keyboardType="number-pad"
                  fieldStyle={s.field} style={s.input} error={errors.fee} value={typingFee ? draft.fee : displayFee(draft.fee)}
                  onChangeText={fee => change({fee})} onFocus={() => { setTypingFee(true); reveal("fee"); }}
                  onBlur={() => setTypingFee(false)} endAdornment={<Text style={u.unit}>đ/giờ</Text>} /></View>
                {editing && Number(draft.fee) !== data.tutor?.hourlyRateVnd &&
                  <Text style={s.note}>Học phí mới chỉ áp dụng cho yêu cầu mới.</Text>}
              </Card>
              <Card style={s.card} {...remember("subjectIds")} onTouchStart={() => { focus.current = "subjectIds"; }}>
                <Text style={s.title}>Môn nhận dạy</Text>
                <Subjects teaching catalogue={{ items: data.subjects, loading: false, retry: form.reload, error: undefined }}
                  ids={draft.subjectIds} change={subjectIds => change({subjectIds})} />
                {!!errors.subjectIds && <Text style={s.error}>{errors.subjectIds}</Text>}
              </Card>
              <View {...remember("area")} onTouchStart={() => { focus.current = "area"; }}><TutorTeachingLocation area={draft.area} error={errors.area} change={area => change({area})} /></View>
            </>}
            {showAvailability && <View {...remember("slots")}>
              {section === "availability" && <View style={[s.row, u.info, { marginBottom: spacing.smPlus }]}>
                <Ionicons name="calendar-outline" size={20} color={colors.primaryDark} />
                <Text style={[s.fill, s.note, u.blue]}>Lịch rảnh từ T2 đến Chủ nhật được áp dụng lặp lại cho tất cả các tuần.</Text>
              </View>}
              <WeeklyAvailabilityEditor slots={draft.slots} change={slots => change({slots})} />
              {!!errors.slots && <Text style={s.error}>{errors.slots}</Text>}
            </View>}
            {showVerification && <View {...remember("photo")}>
              <TutorVerificationSection picker={form.picker} photo={draft.photo} current={data.verification} change={photo => change({photo})} />
              {!!errors.photo && <Text style={s.error}>{errors.photo}</Text>}
            </View>}
            {showProfile && (data.tutor?.tutorReputation?.canAccept === false ?
              <Text style={s.warning}>Uy tín gia sư đang bị hạn chế. Bạn vẫn có thể cập nhật hồ sơ.</Text> :
              !editing && <Checkbox label="Nhận lớp sau khi kích hoạt" checked={draft.accepting}
                onValueChange={accepting => change({accepting})} />)}
          </View>
        </ScrollView>
        {!verificationLocked && <View style={u.footer}>
          {!!form.error && <Text accessibilityRole="alert" style={s.error}>{form.error}</Text>}
          <Button title={submitLabel} style={s.primary} labelStyle={u.cta}
            loading={busy} disabled={editing && !form.dirty} onPress={() => form.submit(reveal)} />
        </View>}
      </>}
    </ScreenContainer>
    <ConfirmDialog visible={!!form.slotWarning} title="Có lịch nằm ngoài khung giờ mới"
      message={form.slotWarning ?? ""}
      onCancel={form.cancelSlotWarning} cancelLabel="Quay lại sửa"
      confirmLabel="Vẫn lưu lịch mới" loading={busy} onConfirm={form.confirmSlotWarning} />
    <ConfirmDialog visible={form.discard} title="Bỏ thay đổi?" message={editing ?
      "Thông tin chưa lưu sẽ bị mất." : "Bạn sẽ quay lại Học viên và mất thông tin chưa lưu."}
      onCancel={form.cancelDiscard} cancelLabel="Ở lại" destructive confirmLabel="Rời đi" onConfirm={form.leave} />
  </KeyboardAvoidingView>;
}

const useExtraStyles = makeStyles(colors => StyleSheet.create({
  header: { paddingHorizontal: spacing.sm, minHeight: 60 },
  stack: { gap: spacing.smPlus },
  info: { backgroundColor: colors.skyWash, padding: spacing.smPlus, borderRadius: radius.md },
  blue: { color: colors.navy },
  bio: { minHeight: 76 },
  unit: { paddingRight: spacing.smPlus, color: colors.textSecondary },
  footer: { paddingHorizontal: spacing.md, paddingVertical: spacing.smPlus, gap: spacing.xs,
    backgroundColor: colors.surface, borderTopWidth: 1, borderColor: colors.border },
  cta: { fontSize: 15 },
}));
