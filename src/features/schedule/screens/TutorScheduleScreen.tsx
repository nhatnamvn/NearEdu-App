import { makeStyles, useColors } from "@/shared/theme/ThemeProvider";
import { NotificationBell } from "@/features/notifications/NotificationBell";
import { messageBooking } from "@/features/chat/navigation";
import { useState } from "react";
import { TutorReviewSheet, type ReviewTarget } from "@/features/review/TutorReviewSheet";
import { router } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { ActivityIndicator, FlatList, StyleSheet, Text, View } from "react-native";
import { Button, EmptyState, ErrorState, Header, Loading, ScreenContainer, SegmentedControl } from "@/shared/components";
import { radius, spacing } from "@/shared/theme";
import { TutorSessionCard } from "../components/TutorSessionCard";
import { useTutorSchedule } from "../hooks/useTutorSchedule";

export default function TutorScheduleScreen({ history }: { history?: boolean }) {
  const s = useStyles();
  const colors = useColors();
  const { tab, change, list, count, now, refresh, more, retry } = useTutorSchedule(history);
  const [target, setTarget] = useState<ReviewTarget>();
  const upcoming = tab === "upcoming";
  const tabs = [
    {value:"upcoming", label:count == null ? "Sắp tới" : "Sắp tới (" + count + ")"},
    {value:"history", label:"Lịch sử"},
  ] as const;
  const failure = list.error && <ErrorState title={list.error.code === "OFFLINE" ? "Không có kết nối mạng" :
    list.failedMore ? "Không tải được trang tiếp theo" : "Không tải được lịch dạy"}
    description={list.error.message} onRetry={retry} variant={list.data?.items.length ? "compact" : "default"} />;
  return <ScreenContainer edges={["left","right"]} padding={0}>
    <Header mode="tutor" title="Lịch dạy của tôi" style={s.header} actions={
      <NotificationBell />} />
    <View style={s.tabs}><SegmentedControl options={tabs} value={tab} onChange={change} /></View>
    {!list.data ? failure ?? <Loading label="Đang tải lịch dạy…" /> :
      <FlatList key={tab} data={list.data.items} contentContainerStyle={s.content}
        keyExtractor={item => item.id} refreshing={list.loading === "refresh"} onRefresh={refresh}
        onEndReachedThreshold={0.3} onEndReached={more}
        ListHeaderComponent={<>
          {upcoming && !!list.data.items.length && <View style={s.tip}>
            <Ionicons name="bulb-outline" color={colors.primary} size={17} />
            <Text style={s.note}>Check-in mở trước giờ dạy 10 phút. Bạn cần check-in trước khi check-out.</Text>
          </View>}
          {!list.failedMore && failure}
        </>}
        renderItem={({item}) => <TutorSessionCard session={item} now={now} history={!upcoming}
          detail={sessionId => router.push({pathname:"/tutor-sessions/[sessionId]",params:{sessionId}})}
          message={() => messageBooking(item.bookingId)}
          viewReview={(sessionId, reviewId) => setTarget({ sessionId, reviewId })} />}
        ListEmptyComponent={!failure ? <EmptyState variant="fullscreen"
          icon={<Ionicons name={upcoming ? "calendar-outline" : "time-outline"} size={32} color={colors.primary} />}
          title={upcoming ? "Chưa có buổi dạy sắp tới" : "Chưa có lịch sử giảng dạy"}
          description={upcoming ? "Các buổi học bạn đã nhận sẽ xuất hiện tại đây." : "Các buổi dạy đã kết thúc sẽ được lưu tại đây."}
          action={upcoming && <Button title="Xem yêu cầu dạy" onPress={() => router.navigate("/tutor")} />} /> : undefined}
        ListFooterComponent={list.failedMore ? failure : list.loading === "more" ? <ActivityIndicator color={colors.primary} /> : undefined} />}
    {target && <TutorReviewSheet key={target.reviewId} {...target} close={() => setTarget(undefined)} />}
  </ScreenContainer>;
}

const useStyles = makeStyles(colors => StyleSheet.create({
  header:{paddingLeft:spacing.md,paddingRight:spacing.smPlus,minHeight:60},
  tabs:{paddingHorizontal:spacing.md,paddingTop:spacing.smPlus},
  content:{padding:spacing.md,gap:spacing.smPlus,flexGrow:1},
  tip:{flexDirection:"row",gap:spacing.sm,padding:spacing.smPlus,borderRadius:radius.md,backgroundColor:colors.skyWash},
  note:{flex:1,fontSize:12,lineHeight:18,color:colors.navy},
}));
