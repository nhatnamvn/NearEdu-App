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
import { Badge, Button, Card, ConfirmDialog, ErrorState, Header, Input, Loading, Modal, ScreenContainer } from "@/shared/components";
import { radius, spacing, typography } from "@/shared/theme";
import { isEvidenceList } from "@/services/evidence";
import type { AppealType } from "@/types/domain";
import { ReviewContent } from "@/features/review/ReviewSheet";
import { tutorBadge } from "@/features/schedule/utils/tutorSchedule";
import { EvidencePicker } from "./EvidencePicker";
import { appealStatus, reasonLabels } from "./reasons";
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
  const [submittedModal, setSubmittedModal] = useState<{ reason: AppealType; absence: boolean }>();
  const finishSubmit = useCallback(() => {
    const dest = submittedModal?.absence ? history : back;
    setSubmittedModal(undefined);
    dest();
  }, [submittedModal, history, back]);
  const leave = useCallback((confirmed=false) => {
    if (submittedModal) {
      finishSubmit();
      return;
    }
    const action=appealExit(description,picker.images.length,busy || picker.busy,confirmed);
    if (action==="confirm") {
      Keyboard.dismiss();
      setDiscard(true);
    } else if (action==="leave") {
      setDiscard(false);
      back();
    }
  },[submittedModal,finishSubmit,description,picker.images.length,picker.busy,busy,back]);
  useFocusEffect(useCallback(() => {
    const listener=BackHandler.addEventListener("hardwareBackPress",()=>{ leave(); return true; });
    return ()=>listener.remove();
  },[leave]));
  const [choice, select] = useState<AppealType>();
  useEffect(() => { setError(""); }, [picker.images, setError]);
  const technicalOptions = data?.appealReasons ?? [];
  const checkReason: AppealType = reporter && data?.attendance.find(a => a.userId === reporter.userId)?.checkedInAt
    ? "missed_check_out" : "missed_check_in";
  const otherCheckedIn = !!data?.attendance.find(a => a.userId !== reporter?.userId)?.checkedInAt;
  const absenceReason: AppealType = teaching ? "learner_absent" : "tutor_absent";
  const submittedNote = (reason: AppealType) => {
    const found = data?.myAppeals?.find((a) => a.reason === reason);
    if (!found) return undefined;
    return `Đã gửi kháng cáo · ${appealStatus[found.status]}`;
  };
  const allReasons: { reason: AppealType; enabled: boolean; note?: string }[] = [
    {
      reason: checkReason,
      enabled: technicalOptions.includes(checkReason),
      note: technicalOptions.includes(checkReason) ? undefined : (submittedNote(checkReason) ?? "Chưa mở hoặc đã hết hạn"),
    },
    {
      reason: "gps_error",
      enabled: technicalOptions.includes("gps_error"),
      note: technicalOptions.includes("gps_error") ? undefined : (submittedNote("gps_error") ?? "Chưa mở hoặc đã hết hạn"),
    },
    {
      reason: absenceReason,
      enabled: !!data?.canReportAbsence,
      note: data?.canReportAbsence ? undefined
        : submittedNote(absenceReason)
        ?? (otherCheckedIn ? "Đối phương đã check-in"
          : data?.reportAfter ? "Mở sau " + stamp(data.reportAfter, data.booking.startAt)
          : "Chưa đủ điều kiện"),
    },
    ...(teaching ? [{
      reason: "incorrect_review" as const,
      enabled: !!data?.review?.canAppeal,
      note: data?.review?.canAppeal ? undefined
        : submittedNote("incorrect_review") ?? (data?.review ? "Đã gửi kháng cáo đánh giá" : "Chưa có đánh giá"),
    }] : []),
  ];
  const enabledReasons = allReasons.filter(item => item.enabled).map(item => item.reason);
  const preferred: AppealType | undefined = dispute ? "incorrect_review" : absent ? absenceReason : undefined;
  const selected = choice && enabledReasons.includes(choice) ? choice
    : preferred && enabledReasons.includes(preferred) ? preferred
    : enabledReasons[0];
  const isAbsence = selected === "tutor_absent" || selected === "learner_absent";
  const isReviewDispute = selected === "incorrect_review";
  const deadline = !isReviewDispute && !isAbsence ? data?.submitDeadlineAt : undefined;
  const remaining = deadline && data?.serverNow ? Math.ceil((Date.parse(deadline) - Date.parse(data.serverNow)) / 60000) : undefined;
  const available = dispute ? !absent && !!review?.canAppeal : enabledReasons.length > 0;
  const unavailable = dispute ? "Đánh giá không khớp hoặc không còn quyền kháng cáo." : absent ? "Buổi học không còn đủ điều kiện báo vắng. Hãy kiểm tra lại điểm danh." :
    remaining !== undefined && remaining <= 0 ? "Đã hết thời hạn gửi kháng cáo." : "Không còn sự cố đủ điều kiện kháng cáo.";
  const title = isAbsence ? (teaching ? "Báo học viên vắng mặt" : "Báo gia sư vắng mặt") : "Gửi kháng cáo";
  function submit() {
    const images = picker.images;
    if (!data || !available || !reporter) return;
    if (!selected || !enabledReasons.includes(selected)) {
      return setError("Vui lòng chọn vấn đề cần kháng cáo.");
    }
    if (!isEvidenceList(images) || (isAbsence && !images.length)) return setError("Vui lòng thêm ảnh minh chứng.");
    if (!description.trim()) return setError("Vui lòng nhập nội dung giải trình.");
    const key = JSON.stringify([id, data.version, selected, reviewId ?? data.review?.id, review?.version ?? data.review?.version, description, images]);
    void send(key, async requestId => {
      if (!await canReadPhotos(images)) return { ok: false, error: {
        code: "VALIDATION_ERROR", retryable: true, message: "Ảnh không còn đọc được. Hãy xóa và chọn lại.",
      } };
      const payload = { sessionId: id, requestId, expectedVersion: data.version, expectedReporterId: reporter.userId,
        expectedMode: reporter.mode, description: description.trim(), images };
      if (selected === "incorrect_review") {
        const targetReview = review ?? (teaching ? data.review : undefined);
        if (!targetReview) return { ok: false, error: { code: "INVALID_STATE", retryable: false, message: unavailable } };
        const latest = await reviews.getReview(targetReview.id);
        if (!latest.ok) return latest;
        const row = latest.data;
        if (row.id !== targetReview.id || row.sessionId !== id || row.learnerId !== data.booking.learnerId ||
            row.tutorId !== data.booking.tutorId || row.version !== targetReview.version || !row.canAppeal) {
          return { ok: false, error: { code: "INVALID_STATE", retryable: false,
            message: "Đánh giá đã thay đổi. Hãy kiểm tra lại trước khi gửi." } };
        }
        return appeal.createAppeal({ ...payload, reason: selected, reviewId: targetReview.id, expectedReviewVersion: targetReview.version });
      }
      return appeal.createAppeal({ ...payload, reason: selected });
    }, isAbsence ? "Đã tiếp nhận báo vắng · Chờ xét duyệt" : "Đã gửi kháng cáo · Chờ xét duyệt", () => {
      void refresh();
      setSubmittedModal({ reason: selected, absence: isAbsence });
    });
  }
  const hasSubmitted = (data?.myAppeals?.length ?? 0) > 0;
  return <KeyboardAvoidingView style={[s.flex, { maxHeight: visibleHeight }]} behavior={Platform.OS === "ios" ? "padding" : undefined}>
    <Header mode={mode} title={title} onBack={() => leave()} style={s.header} />
    <ScreenContainer padding={0} edges={["bottom","left","right"]}>
    {!data ? loading ? <Loading /> : <ErrorState variant="fullscreen" title="Không thể mở buổi học"
      description={loadError?.message} onRetry={loadError?.retryable ? refresh : undefined} /> :
      <>
        <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
          {hasSubmitted && <Card style={s.submittedBox}>
            <View style={s.submittedHead}>
              <Ionicons name="checkmark-circle" size={20} color={colors.successDark} />
              <Text style={s.submittedTitle}>Bạn đã gửi {data.myAppeals!.length} kháng cáo cho buổi này</Text>
            </View>
            {data.myAppeals!.map(a => <View key={a.id} style={s.submittedRow}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={s.body}>{reasonLabels[a.reason]}</Text>
                {!!a.decisionReason && <Text style={s.note}>Phản hồi: {a.decisionReason}</Text>}
              </View>
              <Badge variant={a.status === "pending" ? "warning" : a.status === "approved" ? "success" : "danger"}
                label={appealStatus[a.status]} />
            </View>)}
          </Card>}
          <Card style={s.card}>
            <LessonContext data={data} teaching={teaching} />
            {teaching && <Text style={s.note}>{tutorBadge(data).label}</Text>}
            {review && <ReviewContent value={review} />}
            <Text style={s.note}><Ionicons name="location-outline" size={15} /> {data.booking.meetingPlace.label}</Text>
          </Card>
          <View style={s.notice}>
            <Ionicons name="time-outline" size={20} color={colors.primary} />
            <Text style={s.info}>{!available ? (hasSubmitted ? "Bạn đã gửi kháng cáo cho buổi học này rồi. Trạng thái xử lý hiển thị ở trên." : unavailable) : isAbsence ?
              "Buổi học kết thúc khi gửi báo vắng. Quản trị viên sẽ xem xét minh chứng trước khi quyết định xử lý." :
              deadline && remaining !== undefined ?
                "Hạn gửi " + stamp(deadline, data.booking.startAt) + " · Còn khoảng " +
                  Math.floor(remaining / 60) + " giờ " + remaining % 60 + " phút." :
                "Quản trị viên sẽ xem xét nội dung và minh chứng sau khi bạn gửi."}</Text>
          </View>
          <Card style={s.card}>
            <Text style={s.title}>1. Chọn vấn đề cần kháng cáo</Text>
            {allReasons.map(item => <Pressable key={item.reason} accessibilityRole="radio"
              accessibilityState={{ checked: selected === item.reason, disabled: busy || !item.enabled }}
              disabled={busy || !item.enabled}
              style={[s.choice, selected === item.reason && s.selected, !item.enabled && { opacity: 0.55 }]}
              onPress={() => { select(item.reason); setError(""); }}>
              <Ionicons name={selected === item.reason ? "radio-button-on" : "radio-button-off"} size={21}
                color={selected === item.reason ? colors.primary : colors.textSecondary} />
              <View style={{ flex: 1 }}>
                <Text style={s.body}>{reasonLabels[item.reason]}</Text>
                {!!item.note && <Text style={s.note}>{item.note}</Text>}
              </View>
            </Pressable>)}
          </Card>
          {available && <>
            <Card><EvidencePicker picker={picker} required={isAbsence} disabled={busy} /></Card>
            <Card style={s.card}>
              <Text style={s.title}>3. Mô tả chi tiết lý do *</Text>
              <Input accessibilityLabel="Nội dung giải trình" multiline textAlignVertical="top"
                placeholder={isAbsence ? "Bạn đã chờ bao lâu và liên hệ đối phương như thế nào?" : isReviewDispute ? "Nội dung nào trong đánh giá chưa chính xác?" : "Mô tả sự cố và thời điểm xảy ra…"}
                value={description} disabled={busy} style={s.input} onChangeText={value => { setDescription(value); setError(""); }} />
            </Card>
          </>}
          {loadError && <ErrorState variant="compact" title={loadError.message} onRetry={refresh} />}
        </ScrollView>
        <View style={s.footer}>
          {!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
          {!available && hasSubmitted
            ? <Button title="Quay lại" variant="outline" onPress={back} />
            : <Button title={isAbsence ? "Xác nhận gửi báo vắng" : title} loading={busy}
                disabled={!available || !!loadError || loading || picker.busy ||
                  (!!teaching && (!selected || !description.trim() || (isAbsence && !picker.images.length)))} onPress={submit} />}
        </View>
      </>}
    </ScreenContainer>
    <Modal visible={!!submittedModal}
      title={submittedModal?.absence ? "Đã gửi báo vắng thành công" : "Đã gửi kháng cáo thành công"}
      onClose={finishSubmit}>
      <View style={s.modalBody}>
        <Ionicons name="checkmark-circle" size={44} color={colors.successDark} />
        <Text style={s.modalText}>
          {submittedModal ? `Đã ghi nhận mục "${reasonLabels[submittedModal.reason]}".\nTrạng thái hiện tại: Chờ xét duyệt.` : ""}
        </Text>
        <Text style={s.note}>Quản trị viên sẽ kiểm tra minh chứng và cập nhật kết quả cho bạn sớm nhất.</Text>
      </View>
      <Button title="Đóng & quay lại" onPress={finishSubmit} />
    </Modal>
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
  submittedBox: { gap: spacing.sm, backgroundColor: colors.skyWash, borderColor: colors.primary },
  submittedHead: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  submittedTitle: { flex: 1, color: colors.navy, fontWeight: "700", fontSize: typography.fontSize.md },
  submittedRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingTop: spacing.xs, borderTopWidth: 1, borderTopColor: colors.border },
  modalBody: { alignItems: "center", gap: spacing.sm, paddingVertical: spacing.xs },
  modalText: { color: colors.text, fontSize: typography.fontSize.md, fontWeight: "600", textAlign: "center", lineHeight: 22 },
}));
