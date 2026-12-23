import { makeStyles, useColors } from "@/shared/theme/ThemeProvider";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useCallback, useEffect, useState } from "react";
import { BackHandler, Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { useServices } from "@/features/auth/providers/AuthProvider";
import { useLessonMutation } from "@/features/session/hooks/useLessonMutation";
import { useSessionDetail } from "@/features/session/hooks/useSessionDetail";
import { LessonContext } from "@/features/session/components/LessonContext";
import { stamp } from "@/features/session/utils/display";
import { appealExit } from "./exit";
import { Button, Card, ConfirmDialog, ErrorState, Header, Input, Loading, ScreenContainer } from "@/shared/components";
import { radius, spacing, typography } from "@/shared/theme";
import { isEvidenceList } from "@/services/evidence";
import type { AppealType } from "@/types/domain";
import { ReviewContent } from "@/features/review/ReviewSheet";
import { tutorBadge } from "@/features/schedule/utils/tutorSchedule";
import { EvidencePicker } from "./EvidencePicker";
import { reasonLabels } from "./reasons";
import { canReadPhotos, useEvidencePicker } from "./useEvidencePicker";

type Props = { id: string; absent: boolean; teaching?: boolean; reviewId?: string; back: () => void; history: () => void };

export default function AppealScreen({ id, absent, teaching, reviewId, back, history }: Props) {
  const s = useStyles();
  const colors = useColors();
  const { appeal, review: reviews } = useServices();
  // Limit the entire screen to the visible Android viewport, including the sticky footer.
  const [visibleHeight, setVisibleHeight] = useState<number>();
  useEffect(() => {
    if (Platform.OS !== "android") return;
    const show = Keyboard.addListener("keyboardDidShow", event => setVisibleHeight(event.endCoordinates.screenY));
    const hide = Keyboard.addListener("keyboardDidHide", () => setVisibleHeight(undefined));
    return () => { show.remove(); hide.remove(); };
  }, []);
  const mode = teaching ? "tutor" : "learner";
  const { data, refresh, loading, error: loadError } = useSessionDetail(id, mode);
  const dispute = reviewId !== undefined;
  const review = teaching && data?.review?.id === reviewId ? data?.review : undefined;
  const reporter = data?.participants.find(p => p.mode === mode);
  const { busy, send, error, setError } = useLessonMutation(refresh);
  const picker = useEvidencePicker();
  const [description, setDescription] = useState("");
  const [discard,setDiscard] = useState(false);
  const leave = useCallback((confirmed=false) => {
    const action=appealExit(description,picker.images.length,busy || picker.busy,confirmed);
    if (action==="confirm") {
      Keyboard.dismiss();
      setDiscard(true);
    } else if (action==="leave") {
      setDiscard(false);
      back();
    }
  },[description,picker.images.length,picker.busy,busy,back]);
  useFocusEffect(useCallback(() => {
    const listener=BackHandler.addEventListener("hardwareBackPress",()=>{ leave(); return true; });
    return ()=>listener.remove();
  },[leave]));
  const [choice, select] = useState<AppealType>();
  useEffect(() => { setError(""); }, [picker.images, setError]);
  const options = data?.appealReasons ?? [];
  const selected = dispute ? "incorrect_review" : absent ? (teaching ? "learner_absent" : "tutor_absent") :
    choice && options.includes(choice) ? choice : options.length === 1 ? options[0] : undefined;
  const deadline = !dispute && !absent ? data?.submitDeadlineAt : undefined;
  const remaining = deadline && data?.serverNow ? Math.ceil((Date.parse(deadline) - Date.parse(data.serverNow)) / 60000) : undefined;
  const available = dispute ? !absent && review?.canAppeal : absent ? data?.canReportAbsence : data?.canAppeal;
  const unavailable = dispute ? "Đánh giá không khớp hoặc không còn quyền kháng cáo." : absent ? "Buổi học không còn đủ điều kiện báo vắng. Hãy kiểm tra lại điểm danh." :
    remaining !== undefined && remaining <= 0 ? "Đã hết thời hạn gửi kháng cáo." : "Không còn sự cố đủ điều kiện kháng cáo.";
  const title = absent ? (teaching ? "Báo học viên vắng mặt" : "Báo gia sư vắng mặt") : "Gửi kháng cáo";
  function submit() {
    const images = picker.images;
    if (!data || !available || !reporter) return;
    if (!selected || (selected === "incorrect_review" ? !review : !absent && !options.includes(selected))) {
      return setError("Vui lòng chọn vấn đề cần kháng cáo.");
    }
    if (!isEvidenceList(images) || (absent && !images.length)) return setError("Vui lòng thêm ảnh minh chứng.");
    if (!description.trim()) return setError("Vui lòng nhập nội dung giải trình.");
    const key = JSON.stringify([id, data.version, selected, reviewId, review?.version, description, images]);
    void send(key, async requestId => {
      if (!await canReadPhotos(images)) return { ok: false, error: {
        code: "VALIDATION_ERROR", retryable: true, message: "Ảnh không còn đọc được. Hãy xóa và chọn lại.",
      } };
      const payload = { sessionId: id, requestId, expectedVersion: data.version, expectedReporterId: reporter.userId,
        expectedMode: reporter.mode, description: description.trim(), images };
      if (selected === "incorrect_review") {
        if (!review) return { ok: false, error: { code: "INVALID_STATE", retryable: false, message: unavailable } };
        const latest = await reviews.getReview(review.id);
        if (!latest.ok) return latest;
        const row = latest.data;
        if (row.id !== review.id || row.sessionId !== id || row.learnerId !== data.booking.learnerId ||
            row.tutorId !== data.booking.tutorId || row.version !== review.version || !row.canAppeal) {
          return { ok: false, error: { code: "INVALID_STATE", retryable: false,
            message: "Đánh giá đã thay đổi. Hãy kiểm tra lại trước khi gửi." } };
        }
        return appeal.createAppeal({ ...payload, reason: selected, reviewId: review.id, expectedReviewVersion: review.version });
      }
      return appeal.createAppeal({ ...payload, reason: selected });
    }, absent ? "Đã tiếp nhận báo vắng · Chờ xét duyệt" : "Đã gửi kháng cáo · Chờ xét duyệt", absent ? history : back);
  }
  return <KeyboardAvoidingView style={[s.flex, { maxHeight: visibleHeight }]} behavior={Platform.OS === "ios" ? "padding" : undefined}>
    <ScreenContainer padding={0} edges={teaching ? ["bottom","left","right"] : undefined}>
    <Header mode={mode} title={title} onBack={() => leave()} style={s.header} />
    {!data ? loading ? <Loading /> : <ErrorState variant="fullscreen" title="Không thể mở buổi học"
      description={loadError?.message} onRetry={loadError?.retryable ? refresh : undefined} /> :
      <>
        <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
          <Card style={s.card}>
            <LessonContext data={data} teaching={teaching} />
            {teaching && <Text style={s.note}>{tutorBadge(data).label}</Text>}
            {review && <ReviewContent value={review} />}
            <Text style={s.note}><Ionicons name="location-outline" size={15} /> {data.booking.meetingPlace.label}</Text>
          </Card>
          <View style={s.notice}>
            <Ionicons name="time-outline" size={20} color={colors.primary} />
            <Text style={s.info}>{!available ? unavailable : absent ?
              "Buổi học kết thúc khi gửi báo vắng. Quản trị viên sẽ xem xét minh chứng trước khi quyết định xử lý." :
              deadline && remaining !== undefined ?
                "Hạn gửi " + stamp(deadline, data.booking.startAt) + " · Còn khoảng " +
                  Math.floor(remaining / 60) + " giờ " + remaining % 60 + " phút." :
                "Quản trị viên sẽ xem xét nội dung và minh chứng sau khi bạn gửi."}</Text>
          </View>
          <Card style={s.card}>
            <Text style={s.title}>1. {absent ? "Vấn đề cần báo" : "Chọn vấn đề cần kháng cáo"}</Text>
            {dispute ? <Text style={s.body}>Kháng cáo đánh giá</Text> :
              absent ? <Text style={s.body}>{teaching ? reasonLabels.learner_absent : reasonLabels.tutor_absent} · Bạn đã check-in và chờ tại điểm hẹn.</Text> :
              options.map(reason => <Pressable key={reason} accessibilityRole="radio"
                accessibilityState={{ checked: selected === reason }} disabled={busy}
                style={[s.choice, selected === reason && s.selected]} onPress={() => { select(reason); setError(""); }}>
                <Ionicons name={selected === reason ? "radio-button-on" : "radio-button-off"} size={21}
                  color={selected === reason ? colors.primary : colors.textSecondary} />
                <Text style={s.body}>{reasonLabels[reason]}</Text>
              </Pressable>)}
          </Card>
          <Card><EvidencePicker picker={picker} required={absent} disabled={busy} /></Card>
          <Card style={s.card}>
            <Text style={s.title}>3. Mô tả chi tiết lý do *</Text>
            <Input accessibilityLabel="Nội dung giải trình" multiline textAlignVertical="top"
              placeholder={absent ? "Bạn đã chờ bao lâu và liên hệ đối phương như thế nào?" : dispute ? "Nội dung nào trong đánh giá chưa chính xác?" : "Mô tả sự cố và thời điểm xảy ra…"}
              value={description} disabled={busy} style={s.input} onChangeText={value => { setDescription(value); setError(""); }} />
          </Card>
          {loadError && <ErrorState variant="compact" title={loadError.message} onRetry={refresh} />}
        </ScrollView>
        <View style={s.footer}>
          {!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
          <Button title={absent ? "Xác nhận gửi báo vắng" : title} loading={busy}
            disabled={!available || !!loadError || loading || picker.busy ||
              (!!teaching && (!selected || !description.trim() || (absent && !picker.images.length)))} onPress={submit} />
        </View>
      </>}
    </ScreenContainer>
    <ConfirmDialog visible={discard} destructive title="Bỏ nội dung đang soạn?"
      message="Nội dung và ảnh minh chứng bạn đã thêm sẽ bị mất nếu rời khỏi màn hình."
      cancelLabel="Tiếp tục chỉnh sửa" confirmLabel="Bỏ nội dung"
      onCancel={()=>setDiscard(false)} onConfirm={()=>leave(true)} />
  </KeyboardAvoidingView>;
}

const useStyles = makeStyles(colors => StyleSheet.create({
  header: { paddingHorizontal: spacing.sm, minHeight: 56, borderBottomWidth: 1, borderBottomColor: colors.border },
  flex: { flex: 1 },
  content: { padding: spacing.md, gap: spacing.smPlus },
  card: { gap: spacing.smPlus },
  note: { color: colors.textSecondary, lineHeight: 20 },
  notice: { flexDirection: "row", gap: spacing.sm, padding: spacing.smPlus, backgroundColor: colors.skyWash, borderRadius: radius.lg },
  info: { flex: 1, color: colors.navy, lineHeight: 20 },
  title: { color: colors.text, fontWeight: "700", fontSize: typography.fontSize.md },
  choice: { borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: spacing.smPlus,
    alignItems: "center", gap: spacing.sm, flexDirection: "row", minHeight: 46 },
  selected: { backgroundColor: colors.skyWash, borderColor: colors.primary },
  body: { color: colors.text, lineHeight: 21, flexShrink: 1, fontWeight: "500" },
  input: { minHeight: 116 },
  footer: { gap: spacing.sm, padding: spacing.md, backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border },
  error: { color: colors.errorDark },
}));
