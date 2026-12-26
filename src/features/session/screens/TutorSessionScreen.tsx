import { makeStyles, useColors } from "@/shared/theme/ThemeProvider";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useCallback, useState } from "react";
import { router, useFocusEffect } from "expo-router";
import { BackHandler, RefreshControl, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { Badge, Button, EmptyState, ErrorState, Header, Loading, ScreenContainer } from "@/shared/components";
import { spacing, typography } from "@/shared/theme";
import type { SessionSummary } from "@/types/domain";
import { CancellationPanel } from "@/features/cancellation/CancellationPanel";
import { TutorAppeals } from "@/features/appeal/TutorAppeals";
import { TutorReviewSheet } from "@/features/review/TutorReviewSheet";
import { tutorBadge } from "@/features/schedule/utils/tutorSchedule";
import { SessionSummaryCard } from "../components/SessionSummaryCard";
import { SessionLocationCard } from "../components/SessionLocationCard";
import { AttendancePanel } from "../components/AttendancePanel";
import { SessionCalendar } from "../components/SessionCalendar";
import { useAttendance } from "../hooks/useAttendance";
import { useSessionDetail } from "../hooks/useSessionDetail";
import { participantRecord, personalCompletion } from "../utils/attendance";
import { stamp } from "../utils/display";

type Props = { id: string; back: () => void; complete?: () => void };

export default function TutorSessionScreen({ id, back, complete }: Props) {
  const s = useStyles();
  const { data, loading, error, refresh } = useSessionDetail(id, "tutor");
  const { width, fontScale } = useWindowDimensions();
  const compact = width / fontScale < 390;
  useFocusEffect(useCallback(() => {
    const listener = BackHandler.addEventListener("hardwareBackPress", () => { back(); return true; });
    return () => listener.remove();
  }, [back]));

  const invalid = !complete && data && !personalCompletion(data, "tutor");
  const reason = invalid ? "Bạn chưa hoàn thành buổi dạy này." :
    error?.code === "NOT_FOUND" ? "Không tìm thấy buổi dạy." : error?.message;
  const badge = data && complete && <View style={compact ? s.badge : undefined}><Badge {...tutorBadge(data)} /></View>;
  return <ScreenContainer edges={["bottom", "left", "right"]} padding={0}>
    <Header mode="tutor" title={complete ? "Chi tiết buổi dạy" : "Lịch dạy của tôi"} onBack={back}
      style={s.header} actions={compact ? undefined : badge} />
    {!data || invalid ? (loading ? <Loading label="Đang tải buổi dạy…" /> :
      error?.retryable ? <ErrorState variant="fullscreen" title="Không tải được buổi dạy" description={reason} onRetry={refresh} /> :
      <EmptyState variant="fullscreen" title="Không thể mở buổi dạy" description={reason}
        action={<Button title="Quay lại" onPress={back} />} />) :
      <ScrollView contentContainerStyle={[s.content, !complete && s.center]}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={refresh} />}>
        {error && <ErrorState variant="compact" title="Chưa cập nhật được buổi dạy" description={error.message} onRetry={refresh} />}
        {compact && badge}
        {complete ? <Detail data={data} refresh={refresh} complete={complete} disabled={loading || !!error} /> :
          <Completion data={data} finish={back} />}
      </ScrollView>}
  </ScreenContainer>;
}

function Detail({ data, refresh, complete, disabled }: {
  data: SessionSummary; refresh: () => Promise<void>; complete: () => void; disabled: boolean;
}) {
  const s = useStyles();
  const model = useAttendance(data, "tutor", refresh, complete);
  const [reviewOpen, showReview] = useState(false);
  const history = () => router.dismissTo({ pathname: "/tutor/schedule", params: { completedId: data.id } });
  const appeal = (absent = false) => router.push({ pathname: "/tutor-sessions/[sessionId]/appeal",
    params: { sessionId: data.id, ...(absent ? { report: "absence" } : {}) } });
  const cancellation = <CancellationPanel data={data} refresh={refresh} disabled={disabled} history={history} teaching />;
  const finished = personalCompletion(data, "tutor");
  const hasAppeals = (data.myAppeals?.length ?? 0) > 0;
  return <>
    <SessionSummaryCard data={data} teaching showNote />
    {data.cancellation && cancellation}
    <TutorAppeals data={data} />
    {data.review && <Button title="Xem đánh giá" variant="outline" onPress={() => showReview(true)} />}
    {reviewOpen && data.review && <TutorReviewSheet sessionId={data.id} reviewId={data.review.id} close={() => showReview(false)} />}
    {data.myStatus === "upcoming" && <SessionCalendar data={data} mode="tutor" />}
    <SessionLocationCard place={data.booking.meetingPlace} teaching
      device={model.location && "point" in model.location ? model.location.point : undefined} />
    <AttendancePanel data={data} model={model} teaching disabled={disabled} />
    {data.reportAfter && !data.canReportAbsence && <Text style={s.reason}>
      Gặp Lỗi Check-in/out hoặc Lỗi GPS? Bạn có thể gửi kháng cáo bên dưới. Mục Học viên vắng mặt mở sau {stamp(data.reportAfter, data.booking.startAt)}.
    </Text>}
    {(data.canReportAbsence || data.canAppeal || hasAppeals) && <>
      {(data.canReportAbsence || data.canAppeal) && (!data.reportAfter || data.canReportAbsence) && <Text style={s.reason}>
        Kháng cáo hỗ trợ: Lỗi Check-in/out, Lỗi GPS{data.canReportAbsence ? " hoặc báo Học viên vắng mặt" : ""}.
      </Text>}
      <Button disabled={disabled} variant="outline"
        title={data.canReportAbsence || data.canAppeal ? (hasAppeals ? "Gửi thêm kháng cáo" : "Gửi kháng cáo") : "Xem trạng thái kháng cáo"}
        onPress={() => appeal()} />
    </>}
    {data.submitDeadlineAt && data.serverNow && data.submitDeadlineAt <= data.serverNow &&
      <Text style={s.reason}>Đã hết hạn kháng cáo điểm danh.</Text>}
    {!data.cancellation && cancellation}
    {(finished || data.myStatus === "upcoming" || data.myStatus === "in_progress") &&
      <Button title={finished ? "Xem kết quả buổi dạy" : "Hoàn thành buổi dạy"} disabled={disabled || !finished} onPress={complete} />}
  </>;
}

function Completion({ data, finish }: { data: SessionSummary; finish: () => void }) {
  const s = useStyles();
  const colors = useColors();
  const record = participantRecord(data, "tutor");
  const time = (iso: string) => stamp(iso, data.booking.startAt);
  return <>
    <Ionicons name="checkmark-circle" size={72} color={colors.success} />
    <Text style={s.title}>Hoàn thành buổi dạy!</Text>
    <Text style={s.body}>Cảm ơn bạn đã tận tâm giảng dạy trong buổi học hôm nay.</Text>
    <SessionSummaryCard data={data} teaching />
    {record?.checkedInAt && record.checkedOutAt && <Text style={s.success}>
      ✓ Check-in {time(record.checkedInAt)} · Check-out {time(record.checkedOutAt)}
    </Text>}
    <Text style={s.body}>{data.state === "completed" ? "Cả hai đã hoàn thành buổi học." :
      "Bạn đã hoàn tất phần của mình. Học viên chưa check-out."}</Text>
    <Button style={s.full} size="lg" title="Hoàn tất (Về Lịch dạy)" onPress={finish} />
  </>;
}

const useStyles = makeStyles(colors => StyleSheet.create({
  header: { minHeight: 56, paddingHorizontal: spacing.sm },
  badge: { alignSelf: "flex-start" },
  content: { gap: spacing.md, padding: spacing.md, paddingBottom: spacing.lg },
  center: { flexGrow: 1, alignItems: "center", justifyContent: "center" },
  title: { fontSize: typography.fontSize.xl, color: colors.text, fontWeight: "700", textAlign: "center" },
  body: { fontSize: typography.fontSize.md, lineHeight: 23, color: colors.textSecondary, textAlign: "center" },
  success: { color: colors.successDark, fontWeight: "600", textAlign: "center" },
  full: { alignSelf: "stretch" },
  reason: { color: colors.textSecondary, lineHeight: 20 },
}));
