import { makeStyles, useColors } from "@/shared/theme/ThemeProvider";
import { NotificationBell } from "@/features/notifications/NotificationBell";
import { useState } from "react";
import { ReviewSheet } from "@/features/review/ReviewSheet";
import Ionicons from "@expo/vector-icons/Ionicons";
import { FlatList, RefreshControl, StyleSheet, Text, View } from "react-native";
import { ConfirmDialog, ErrorState, Header, Loading, ScreenContainer, SegmentedControl } from "@/shared/components";
import { radius, spacing, typography } from "@/shared/theme";
import { ScheduleCard, type ScheduleNavigation } from "../components/ScheduleCard";
import { ScheduleEmptyState } from "../components/ScheduleEmptyState";
import { useLearnerSchedule } from "../hooks/useLearnerSchedule";
import { useWithdrawBooking } from "../hooks/useWithdrawBooking";
import { scheduleTab, when } from "../utils/schedule";

type Props = { initialTab?: unknown; navigation: ScheduleNavigation };

export default function LearnerScheduleScreen({ initialTab, navigation }: Props) {
  const s = useStyles();
  const colors = useColors();
  const [reviewId, setReviewId] = useState<string>();
  const model = useLearnerSchedule(scheduleTab(initialTab));
  const { tab, counts, list, now, refresh, more } = model;
  const withdrawal = useWithdrawBooking(model.invalidate);
  const selected = withdrawal.selected;
  const date = selected && when(selected, now);
  const tabs = [
    { value: "pending", label: "Chờ xác nhận" + (counts ? " (" + counts.pending + ")" : "") },
    { value: "upcoming", label: "Sắp tới" + (counts ? " (" + counts.upcoming + ")" : "") },
    { value: "history", label: "Lịch sử" },
  ] as const;
  const error = list.error && <ErrorState title={list.error.code === "OFFLINE" ? "Không có kết nối mạng" :
    list.failedMore ? "Không tải được trang tiếp theo" : "Không tải được lịch học"}
    description={list.error.message} variant={list.data?.items.length ? "compact" : "default"}
    onRetry={list.failedMore ? more : refresh} />;
  const hint = tab === "pending" ? "Khi gia sư xác nhận, buổi học sẽ chuyển sang Sắp tới." :
    tab === "upcoming" ? "Bạn có thể check-in từ 10 phút trước giờ học tại điểm hẹn." : undefined;
  return <ScreenContainer padding={0} edges={["top", "left", "right"]} backgroundColor={colors.surface}>
    <Header title="Lịch học của tôi" style={s.header} actions={
      <NotificationBell />} />
    <View>
      <SegmentedControl variant="underline" value={tab} options={tabs} onChange={model.change} />
    </View>
    <FlatList key={tab} style={s.list} contentContainerStyle={s.body}
      data={list.data?.items ?? []} keyExtractor={row => row.id}
      extraData={now} initialNumToRender={4}
      refreshControl={<RefreshControl colors={[colors.primary]} tintColor={colors.primary}
        refreshing={!!list.data && list.loading === "refresh"} onRefresh={refresh} />}
      ListHeaderComponent={<>
        {!list.failedMore && error}
        {!!list.data?.items.length && hint && <View style={s.banner}>
          <Ionicons name="bulb-outline" size={18} color={colors.primaryDark} />
          <Text style={s.tip}>{hint}</Text>
        </View>}
      </>}
      ListEmptyComponent={list.error ? undefined : !list.data ? <Loading label="Đang tải lịch học…" /> :
        <ScheduleEmptyState tab={tab} explore={navigation.explore} />}
      renderItem={({ item }) => <ScheduleCard row={item} tab={tab} now={now} navigation={navigation}
        withdraw={withdrawal.open}
        review={setReviewId} />}
      onEndReachedThreshold={0.35} onEndReached={() => { if (!list.error && !list.loading) more(); }}
      ListFooterComponent={list.loading === "more" ? <Loading label="Đang tải thêm…" /> : list.failedMore ? error : undefined}
    />
    {reviewId && <ReviewSheet sessionId={reviewId} close={() => setReviewId(undefined)} changed={refresh} />}
    {selected && date && <ConfirmDialog visible destructive title="Rút yêu cầu đặt lịch?"
      message={["Bạn có chắc muốn rút yêu cầu đặt lịch này không?", "",
        selected.tutor.displayName, selected.subjectName, date.day, date.time].join("\n")}
      cancelLabel="Quay lại" confirmLabel="Rút yêu cầu" loading={withdrawal.loading}
      onCancel={withdrawal.close} onConfirm={withdrawal.confirm} />}
  </ScreenContainer>;
}

const useStyles = makeStyles(colors => StyleSheet.create({
  header: { paddingHorizontal: spacing.md, minHeight: 56 },
  list: { backgroundColor: colors.background },
  body: { flexGrow: 1, paddingHorizontal: spacing.md, gap: spacing.smPlus, paddingBottom: spacing.md },
  banner: { marginTop: spacing.md, padding: spacing.smPlus, flexDirection: "row", alignItems: "center",
    gap: spacing.sm, borderRadius: radius.lg, backgroundColor: colors.skyWash },
  tip: { flex: 1, fontSize: typography.fontSize.sm, lineHeight: 19, color: colors.navy },
}));
