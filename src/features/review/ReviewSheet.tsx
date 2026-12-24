import { makeStyles, useColors } from "@/shared/theme/ThemeProvider";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useServices } from "@/features/auth/providers/AuthProvider";
import { LessonContext } from "@/features/session/components/LessonContext";
import { useLessonMutation } from "@/features/session/hooks/useLessonMutation";
import { useSessionDetail } from "@/features/session/hooks/useSessionDetail";
import { reviewDate } from "@/features/tutor/utils/tutorDetail";
import { stamp } from "@/features/session/utils/display";
import { BottomSheet, Button, ErrorState, Input, Loading } from "@/shared/components";
import { radius, spacing, typography } from "@/shared/theme";
import type { Review, ReviewStars } from "@/types/domain";

const ratings = [1, 2, 3, 4, 5] as const;
const labels = ["Chạm để chọn số sao", "Rất không hài lòng", "Chưa hài lòng", "Bình thường", "Hài lòng", "Tuyệt vời!"];

function Stars({ value, select }: { value?: ReviewStars; select?: (value: ReviewStars) => void }) {
  const s = useStyles();
  const colors = useColors();
  return <View style={s.rating}>
    <View style={s.stars}>
      {ratings.map(n => <Pressable key={n} accessibilityRole="button" accessibilityLabel={n + " sao"}
        accessibilityState={{ selected: n === value }} disabled={!select} onPress={() => select?.(n)} style={s.star}>
        <Ionicons name={value && n <= value ? "star" : "star-outline"} size={36}
          color={value && n <= value ? colors.warning : colors.textDisabled} />
      </Pressable>)}
    </View>
    <Text style={s.level}>{labels[value ?? 0]}{value ? " (" + value + "/5 sao)" : ""}</Text>
  </View>;
}

function ExistingReview({ id, sessionId }: { id: string; sessionId: string }) {
  const { review } = useServices();
  const [value, setValue] = useState<Review>();
  const [attempt, retry] = useState(0);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    setError("");
    void review.getReview(id).then(result => {
      if (!active) return;
      if (result.ok && result.data.sessionId === sessionId) setValue(result.data);
      else setError(result.ok ? "Đánh giá không khớp buổi học." : result.error.message);
    }).catch(() => { if (active) setError("Không tải được đánh giá."); });
    return () => { active = false; };
  }, [id, sessionId, review, attempt]);
  if (error) return <ErrorState variant="compact" title={error} onRetry={() => retry(n => n + 1)} />;
  if (!value) return <Loading />;
  return <ReviewContent value={value} />;
}

export function ReviewContent({ value }: { value: Review }) {
  const s = useStyles();
  return <>
    <Stars value={value.stars} />
    {!!value.comment && <Text selectable style={s.comment}>{value.comment}</Text>}
    <Text style={s.note}>Đã gửi lúc {stamp(value.createdAt, value.createdAt)} · {reviewDate(value.createdAt)}</Text>
  </>;
}

type Props = { sessionId: string; close: () => void; changed: () => void };

export function ReviewSheet({ sessionId, close, changed }: Props) {
  const s = useStyles();
  const { review } = useServices();
  const detail = useSessionDetail(sessionId);
  const { data, refresh } = detail;
  const [stars, choose] = useState<ReviewStars>();
  const [comment, setComment] = useState("");
  const { send, error, setError, busy } = useLessonMutation(() => { changed(); return refresh(); });
  const eligibility = data?.reviewEligibility;
  function submit() {
    if (!stars || !data || !eligibility?.canReview) return setError("Vui lòng chọn số sao.");
    void send(JSON.stringify([stars, comment, data.version]), requestId =>
      review.createReview({ sessionId, expectedVersion: data.version, requestId, stars, comment: comment.trim() || undefined }),
      "Cảm ơn bạn đã đánh giá", () => { close(); changed(); });
  }
  return <BottomSheet visible title={eligibility?.isReviewed ? "Đánh giá của bạn" : "Đánh giá buổi học"}
    onClose={() => !busy && close()} footer={eligibility?.canReview &&
      <Button title="Gửi đánh giá" onPress={submit} loading={busy} disabled={detail.loading || !!detail.error} />}>
    {detail.error && <ErrorState variant="compact" title={detail.error.message} onRetry={refresh} />}
    {data ? <>
      <LessonContext data={data} />
      {data.state === "completed" && <Text style={s.verified}><Ionicons name="checkmark-circle" /> Đã học thực tế · Check-in và Check-out</Text>}
      {eligibility?.isReviewed && eligibility.reviewId ?
        <ExistingReview id={eligibility.reviewId} sessionId={sessionId} /> :
        eligibility?.canReview ? <>
          <Stars value={stars} select={busy ? undefined : n => { choose(n); setError(""); }} />
          <Input label="Nhận xét chi tiết (không bắt buộc)" placeholder="Chia sẻ cảm nhận về buổi học…"
            value={comment} onChangeText={setComment} style={s.input} multiline disabled={busy} textAlignVertical="top" />
          <Text style={s.note}><Ionicons name="notifications-outline" /> Gia sư sẽ nhận được thông báo về đánh giá này.</Text>
        </> : <Text style={s.note}>Buổi học chưa đủ điều kiện đánh giá.</Text>}
    </> : detail.loading && <Loading />}
    {!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
  </BottomSheet>;
}

const useStyles = makeStyles(colors => StyleSheet.create({
  verified: { color: colors.successDark, fontWeight: "600", textAlign: "center" },
  rating: { gap: spacing.sm, alignItems: "center" },
  stars: { flexDirection: "row", justifyContent: "center", width: "100%" },
  star: { flex: 1, maxWidth: 56, height: 48, alignItems: "center", justifyContent: "center" },
  level: { color: colors.warningDark, fontSize: typography.fontSize.md, fontWeight: "700" },
  note: { color: colors.textSecondary, lineHeight: 20 },
  error: { color: colors.errorDark },
  input: { minHeight: 96 },
  comment: { color: colors.text, backgroundColor: colors.background, padding: spacing.md, lineHeight: 23, borderRadius: radius.lg },
}));
