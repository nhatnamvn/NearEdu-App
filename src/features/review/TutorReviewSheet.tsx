import { makeStyles, useColors } from "@/shared/theme/ThemeProvider";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { StyleSheet, Text, View } from "react-native";
import { LessonContext } from "@/features/session/components/LessonContext";
import { useSessionDetail } from "@/features/session/hooks/useSessionDetail";
import { appealStatus } from "@/features/appeal/reasons";
import { BottomSheet, Button, ErrorState, Loading } from "@/shared/components";
import { spacing } from "@/shared/theme";
import { ReviewContent } from "./ReviewSheet";

export type ReviewTarget = { sessionId: string; reviewId: string };

export function TutorReviewSheet({ sessionId, reviewId, close }: ReviewTarget & { close: () => void }) {
  const s = useStyles();
  const colors = useColors();
  const { data, loading, error, refresh } = useSessionDetail(sessionId, "tutor");
  const review = data?.review;
  const valid = data && review && review.id === reviewId && review.sessionId === sessionId &&
    review.tutorId === data.booking.tutorId && review.learnerId === data.booking.learnerId;
  const dispute = data?.myAppeals?.find(a => a.reviewId === reviewId && a.reason === "incorrect_review");
  const allowed = valid && review?.canAppeal && !dispute && !loading && !error;
  function open() {
    if (!allowed) return;
    close();
    router.push({ pathname: "/tutor-sessions/[sessionId]/appeal", params: { sessionId, reviewId } });
  }
  return <BottomSheet visible title="Đánh giá từ học viên" onClose={close}
    footer={<View style={s.actions}>
      <Button title="Đóng" variant="outline" onPress={close} />
      {allowed && <Button title="Kháng cáo đánh giá" onPress={open}
        leadingIcon={<Ionicons name="flag-outline" color={colors.white} size={18} />} />}
    </View>}>
    {error ? <ErrorState variant="compact" title={error.message} onRetry={error.retryable ? refresh : undefined} /> :
      !data && loading ? <Loading /> : !valid ? <Text>Không tìm thấy đánh giá của buổi dạy.</Text> : <>
        <LessonContext data={data} teaching />
        <ReviewContent value={review} />
        {dispute ? <Text style={s.info}>{appealStatus[dispute.status]}{dispute.decisionReason && "\n" + dispute.decisionReason}</Text> :
          allowed && <Text style={s.info}>Nếu đánh giá sai sự thật, bạn có thể gửi kháng cáo kèm ảnh minh chứng để quản trị viên xem xét.</Text>}
      </>}
  </BottomSheet>;
}

const useStyles = makeStyles(colors => StyleSheet.create({
  actions: { gap: spacing.sm },
  info: { color: colors.navy, backgroundColor: colors.skyWash, padding: spacing.smPlus, lineHeight: 21 },
}));
