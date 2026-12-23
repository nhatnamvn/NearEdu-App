import { makeStyles, useColors } from "@/shared/theme/ThemeProvider";
import Ionicons from "@expo/vector-icons/Ionicons";
import { StyleSheet, Text, View } from "react-native";
import { Avatar, Button, Card, EmptyState, ErrorState, Skeleton } from "@/shared/components";
import { spacing, typography } from "@/shared/theme";
import type { TutorPublicProfile, TutorReview } from "@/types/domain";
import { useTutorReviews } from "../hooks/useTutorDetail";
import { reviewDate } from "../utils/tutorDetail";
import { Rating, useSection } from "./TutorProfile";

function TutorReviewCard({ review }: { review: TutorReview }) {
  const section = useSection();
  const s = useStyles();
  const colors = useColors();
  return <View style={s.review}>
    <View style={s.author}>
      <Avatar size={38} name={review.learnerName} uri={review.learnerAvatarUrl} />
      <View style={s.byline}>
        <Text style={s.name}>{review.learnerName}</Text>
        <Text style={s.date}>{reviewDate(review.createdAt)}</Text>
      </View>
      <View accessible accessibilityLabel={review.stars + " trên 5 sao"} style={s.stars}>
        {[1, 2, 3, 4, 5].map(n => <Ionicons key={n} name={n <= review.stars ? "star" : "star-outline"}
          color={colors.warning} size={14} />)}
      </View>
    </View>
    <View style={s.attended}>
      <Ionicons name="checkmark-circle" color={colors.success} size={15} />
      <Text style={s.proof}>Đã học thực tế</Text>
    </View>
    {!!review.comment?.trim() && <Text style={section.body}>{review.comment}</Text>}
  </View>;
}

export function TutorReviewSection({ profile }: { profile: TutorPublicProfile }) {
  const section = useSection();
  const s = useStyles();
  const colors = useColors();
  const reviews = useTutorReviews(profile.tutorId);
  const remaining = profile.ratingCount - reviews.items.length;
  return <Card style={section.card}>
    <Text style={section.title}>Đánh giá từ học viên</Text>
    {profile.ratingCount > 0 && <View style={s.start}><Rating value={profile} /></View>}
    {reviews.items.map(review => <TutorReviewCard key={review.id} review={review} />)}
    {reviews.loading ? <Skeleton height={82} /> : reviews.error ?
      <ErrorState variant="compact" title="Không tải được đánh giá" description={reviews.error.message} onRetry={reviews.retry} />
      : !reviews.items.length ? <EmptyState variant="compact" title="Gia sư chưa có đánh giá từ học viên."
        description="" icon={<Ionicons name="chatbubbles-outline" color={colors.primary} size={22} />} />
      : reviews.nextCursor && <Button variant="ghost" size="sm" onPress={reviews.more}
        title={"Xem thêm đánh giá" + (remaining > 0 ? " (" + remaining + ")" : "")} />}
  </Card>;
}

const useStyles = makeStyles(colors => StyleSheet.create({
  start: { alignSelf: "flex-start" },
  review: { gap: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.border, paddingTop: spacing.smPlus },
  author: { flexDirection: "row", alignItems: "center", gap: spacing.sm, flexWrap: "wrap" },
  byline: { flexBasis: 98, flexGrow: 1, gap: 2 },
  name: { color: colors.text, fontSize: typography.fontSize.sm, fontWeight: "600" },
  date: { color: colors.textSecondary, fontSize: typography.fontSize.xs },
  stars: { flexDirection: "row", gap: 1 },
  attended: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  proof: { fontSize: typography.fontSize.xs, color: colors.successDark, fontWeight: "600" },
}));
