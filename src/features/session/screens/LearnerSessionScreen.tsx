import { makeStyles, useColors } from "@/shared/theme/ThemeProvider";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useCallback, useState } from "react";
import { useFocusEffect } from "expo-router";
import { BackHandler, RefreshControl, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { Badge, Button, Card, EmptyState, ErrorState, Header, Loading, ScreenContainer } from "@/shared/components";
import { spacing, typography } from "@/shared/theme";
import type { SessionSummary } from "@/types/domain";
import { CancellationPanel } from "@/features/cancellation/CancellationPanel";
import { appealStatus, reasonLabels } from "@/features/appeal/reasons";
import { ReviewSheet } from "@/features/review/ReviewSheet";
import { SessionSummaryCard } from "../components/SessionSummaryCard";
import { SessionLocationCard } from "../components/SessionLocationCard";
import { AttendancePanel } from "../components/AttendancePanel";
import { SessionCalendar } from "../components/SessionCalendar";
import { useAttendance } from "../hooks/useAttendance";
import { useSessionDetail } from "../hooks/useSessionDetail";
import { personalCompletion } from "../utils/attendance";
import { sessionBadge, stamp } from "../utils/display";

type DetailNavigation = { history: () => void; appeal: (absent: boolean) => void; profile: (id: string) => void; complete: () => void };
type Navigation = DetailNavigation | { rebook: (tutorId: string, subjectId: string) => void };
type Props = { id: string; back: () => void; navigation: Navigation };

export default function LearnerSessionScreen({ id, back, navigation }: Props) {
  const s = useStyles();
  const { data, loading, error, refresh } = useSessionDetail(id);
  const completion = "rebook" in navigation;
  const { height } = useWindowDimensions();
  useFocusEffect(useCallback(() => {
    const listener = BackHandler.addEventListener("hardwareBackPress", () => { back(); return true; });
    return () => listener.remove();
  }, [back]));
  const invalid = completion && data && !personalCompletion(data, "learner");
  const reason = invalid ? "Bạn chưa hoàn thành buổi học này." :
    error?.code === "NOT_FOUND" ? "Không tìm thấy buổi học." : error?.message;
  return <ScreenContainer padding={0}>
    <Header title={completion ? "Buổi học của tôi" : "Chi tiết buổi học"} onBack={back} style={s.header}
      actions={data && !completion ? <View><Badge {...sessionBadge(data)} /></View> : undefined} />
    {!data || invalid ? (loading ? <Loading label="Đang tải buổi học…" /> :
      error?.retryable ? <ErrorState variant="fullscreen" title="Không tải được buổi học" description={reason} onRetry={refresh} /> :
      <EmptyState variant="fullscreen" title="Không thể mở buổi học" description={reason}
        action={<Button title="Quay lại" onPress={back} />} />) :
      <ScrollView contentContainerStyle={[s.content, completion && s.center, completion && height < 720 && s.compact]}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={refresh} />}>
        {error && <ErrorState variant="compact" title="Chưa cập nhật được buổi học" description={error.message} onRetry={refresh} />}
        {"rebook" in navigation ?
          <Completion data={data} refresh={refresh} finish={back} rebook={() => navigation.rebook(data.booking.tutorId, data.booking.subjectId)} /> :
          <Detail data={data} navigation={navigation} refresh={refresh} disabled={!!error || loading} />}
      </ScrollView>}
  </ScreenContainer>;
}

function Detail({ data, navigation, refresh, disabled }: {
  data: SessionSummary; navigation: DetailNavigation; refresh: () => Promise<void>; disabled: boolean;
}) {
  const s = useStyles();
  const colors = useColors();
  const model = useAttendance(data, "learner", refresh, navigation.complete);
  const hasAppeals = (data.myAppeals?.length ?? 0) > 0;

  return <>
    <SessionSummaryCard data={data} profile={navigation.profile} />
    {data.cancellation && <CancellationPanel data={data} refresh={refresh} history={navigation.history} disabled={disabled} />}
    {data.myAppeals?.map(a => <Card key={a.id} style={s.case}>
      <View style={s.caseHeader}>
        <Ionicons name={a.status === "rejected" ? "alert-circle" : "checkmark-circle"} size={20}
          color={a.status === "pending" ? colors.warningDark : a.status === "approved" ? colors.successDark : colors.errorDark} />
        <Text style={s.subject}>Đã gửi kháng cáo · {reasonLabels[a.reason]}</Text>
      </View>
      <View style={s.badge}><Badge variant={a.status === "pending" ? "warning" : a.status === "approved" ? "success" : "danger"}
        label={appealStatus[a.status]} /></View>
      {!!a.decisionReason && <Text style={s.reply}>Ghi chú: {a.decisionReason}</Text>}
    </Card>)}
    {data.myStatus === "upcoming" && <SessionCalendar data={data} />}
    <SessionLocationCard place={data.booking.meetingPlace}
      device={model.location && "point" in model.location ? model.location.point : undefined} />
    <AttendancePanel model={model} data={data} disabled={disabled} />
    {personalCompletion(data, "learner") && <Button title="Xem kết quả buổi học" onPress={navigation.complete} />}
    <ReviewAction data={data} refresh={refresh} />
    {data.reportAfter && !data.canReportAbsence && <Text style={s.reply}>
      Gặp Lỗi Check-in/out hoặc Lỗi GPS? Bạn có thể gửi kháng cáo bên dưới. Mục Gia sư vắng mặt mở sau {stamp(data.reportAfter, data.booking.startAt)}.
    </Text>}
    {(data.canReportAbsence || data.canAppeal || hasAppeals) && <>
      {(data.canReportAbsence || data.canAppeal) && (!data.reportAfter || data.canReportAbsence) && <Text style={s.reply}>
        Kháng cáo hỗ trợ: Lỗi Check-in/out, Lỗi GPS{data.canReportAbsence ? " hoặc báo Gia sư vắng mặt" : ""}.
      </Text>}
      <Button variant="outline" disabled={disabled}
        title={data.canReportAbsence || data.canAppeal ? (hasAppeals ? "Gửi thêm kháng cáo" : "Gửi kháng cáo") : "Xem trạng thái kháng cáo"}
        onPress={() => navigation.appeal(false)} />
    </>}
    {!data.cancellation && <CancellationPanel data={data} refresh={refresh} history={navigation.history} disabled={disabled} />}
  </>;
}

function ReviewAction({ data, refresh, primary }: { data: SessionSummary; refresh: () => void; primary?: boolean }) {
  const s = useStyles();
  const [open, toggle] = useState(false);
  const allowed = data.reviewEligibility;
  if (!allowed?.canReview && !allowed?.isReviewed) return null;
  return <>
    <Button style={s.full} variant={primary && !allowed.isReviewed ? "primary" : "outline"}
      title={allowed.isReviewed ? "Xem đánh giá" : "Viết đánh giá"} onPress={() => toggle(true)} />
    {open && <ReviewSheet sessionId={data.id} close={() => toggle(false)} changed={refresh} />}
  </>;
}

function Completion({ data, finish, rebook, refresh }: { data: SessionSummary; refresh: () => void; finish: () => void; rebook: () => void }) {
  const s = useStyles();
  const colors = useColors();
  const { height } = useWindowDimensions();

  return <>
    <Ionicons name="checkmark-circle" size={height < 720 ? 52 : 72} color={colors.success} />
    <Text style={s.title}>Hoàn thành buổi học!</Text>
    <Text style={s.description}>Bạn đã check-in và check-out hợp lệ. Hãy đánh giá gia sư nhé!</Text>
    <SessionSummaryCard data={data} />
    <ReviewAction data={data} refresh={refresh} primary />
    <Button style={s.full} variant="outline" title="Đặt lại lịch" onPress={rebook} />
    <Button style={s.full} size="lg" variant={data.reviewEligibility?.canReview ? "outline" : "primary"} title="Hoàn tất" onPress={finish} />
  </>;
}

const useStyles = makeStyles(colors => StyleSheet.create({
  header: { minHeight: 56, paddingHorizontal: spacing.sm, borderBottomColor: colors.border, borderBottomWidth: 1 },
  content: { gap: spacing.md, padding: spacing.md, paddingBottom: spacing.lg },
  compact: { gap: spacing.sm, paddingVertical: spacing.smPlus, paddingBottom: spacing.md },
  center: { flexGrow: 1, alignItems: "center", justifyContent: "center" },
  title: { fontSize: typography.fontSize.xl, color: colors.text, fontWeight: "700", textAlign: "center" },
  description: { fontSize: typography.fontSize.md, lineHeight: 23, color: colors.textSecondary, textAlign: "center" },
  full: { alignSelf: "stretch" },
  link: { textDecorationLine: "underline" },
  case: { gap: spacing.sm },
  caseHeader: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  badge: { alignSelf: "flex-start" },
  subject: { color: colors.text, fontWeight: "700", fontSize: typography.fontSize.md, flex: 1 },
  reply: { color: colors.textSecondary, lineHeight: 20 },
}));
