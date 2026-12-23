import { makeStyles, useColors } from "@/shared/theme/ThemeProvider";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useState } from "react";
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { Avatar, Card } from "@/shared/components";
import { radius, spacing, typography } from "@/shared/theme";
import type { ReviewSummary, TutorPublicProfile } from "@/types/domain";
import { formatDistance, formatHourlyRate, formatRating } from "@/features/discovery/utils/format";

export function Rating({ value }: { value: ReviewSummary }) {
  const s = useStyles();
  const colors = useColors();
  const { ratingAverage, ratingCount } = value;
  if (!ratingCount || ratingAverage == null || !Number.isFinite(ratingAverage))
    return <Text style={s.secondary}>Chưa có đánh giá</Text>;
  return <View style={s.row}>
    <Text style={s.rating}>{formatRating(ratingAverage)}</Text>
    <Ionicons name="star" color={colors.warning} size={15} accessibilityLabel="sao" />
    <Text style={s.secondary}>({ratingCount} đánh giá)</Text>
  </View>;
}

export function TutorProfileHeader({ profile: p }: { profile: TutorPublicProfile }) {
  const s = useStyles();
  const colors = useColors();
  return <Card style={s.hero}>
    <Avatar size={84} name={p.displayName} uri={p.avatarUrl} />
    <Text style={s.name}>{p.displayName}</Text>
    {p.verified && <View style={s.verified}>
      <Ionicons name="checkmark-circle" size={16} color={colors.success} />
      <Text style={s.approved}>Đã xác thực thẻ sinh viên</Text>
    </View>}
    <Text style={s.school}>{p.school}</Text>
    {!!p.major?.trim() && <Text style={s.school}>Ngành {p.major}</Text>}
    <View style={s.row}>
      <Rating value={p} />
      <Text style={s.secondary}>· {p.completedSessionCount} buổi đã dạy</Text>
    </View>
  </Card>;
}

export function TutorQuickStats({ profile: p }: { profile: TutorPublicProfile }) {
  const s = useStyles();
  const { width, fontScale } = useWindowDimensions();
  const stacked = width / fontScale < 358;
  const stats = [
    ["Học phí", formatHourlyRate(p.hourlyRateVnd)],
    ["Khoảng cách", formatDistance(p.distanceM) || "Chưa rõ"],
    ["Đã dạy", p.completedSessionCount + " buổi"],
  ];
  return <View style={stacked ? s.stack : s.stats}>
    {stats.map(([label, value], i) => <Card key={label} style={[s.tile, stacked ? s.horizontal : s.cell, !stacked && i === 0 && s.fee]}>
      <Text style={s.secondary}>{label}</Text>
      <Text style={s.metric}>{value}</Text>
    </Card>)}
  </View>;
}

export function TutorIntroduction({ profile }: { profile: TutorPublicProfile }) {
  const section = useSection();
  const s = useStyles();
  const colors = useColors();
  const [expanded, expand] = useState(false);
  const [long, setLong] = useState(false);
  const intro = profile.bio?.trim() || "Gia sư chưa cập nhật phần giới thiệu.";
  return <Card style={section.card}>
    <Text style={section.title}>Giới thiệu &amp; Môn dạy</Text>
    <View>
      <Text style={section.body} numberOfLines={expanded ? undefined : 3}>{intro}</Text>
      <Text accessible={false} importantForAccessibility="no-hide-descendants" aria-hidden
        style={[section.body, s.measure]} onTextLayout={e => setLong(e.nativeEvent.lines.length > 3)}>{intro}</Text>
      {long && <Pressable accessibilityRole="button" accessibilityState={{ expanded }} style={s.more}
        hitSlop={4} onPress={() => expand(!expanded)}>
        <Text style={s.link}>{expanded ? "Thu gọn" : "Xem thêm"}</Text>
        <Ionicons name={expanded ? "chevron-up" : "chevron-down"} size={14} color={colors.primary} />
      </Pressable>}
    </View>
    <View style={s.subjects}>
      {profile.subjects.map(subject => <View style={s.chip} key={subject.id}>
        <Text style={s.chipText}>{subject.name}</Text>
      </View>)}
    </View>
  </Card>;
}

export const useSection = makeStyles(colors => StyleSheet.create({
  card: { gap: spacing.smPlus },
  title: { fontSize: typography.fontSize.md, color: colors.text, fontWeight: "700" },
  body: { fontSize: typography.fontSize.sm, color: colors.textSecondary, lineHeight: 21 },
}));

const useStyles = makeStyles(colors => StyleSheet.create({
  hero: { alignItems: "center", gap: spacing.sm },
  name: { fontSize: typography.fontSize.xl, color: colors.text, fontWeight: "700", textAlign: "center" },
  verified: { flexDirection: "row", alignItems: "center", gap: spacing.xs, backgroundColor: colors.successLight,
    borderRadius: radius.full, paddingHorizontal: spacing.smPlus, paddingVertical: spacing.xs },
  approved: { color: colors.successDark, fontSize: typography.fontSize.xs, fontWeight: "600", flexShrink: 1 },
  school: { color: colors.textSecondary, fontSize: typography.fontSize.sm, textAlign: "center" },
  row: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", justifyContent: "center", gap: spacing.xs },
  rating: { color: colors.text, fontWeight: "700", fontSize: typography.fontSize.sm },
  secondary: { color: colors.textSecondary, fontSize: typography.fontSize.xs },
  stats: { flexDirection: "row", gap: spacing.sm },
  stack: { gap: spacing.xs },
  tile: { alignItems: "center", justifyContent: "center", paddingVertical: spacing.smPlus, gap: spacing.xs },
  cell: { flex: 1, paddingHorizontal: spacing.xs },
  fee: { flex: 1.2 },
  horizontal: { flexDirection: "row", justifyContent: "space-between", flexWrap: "wrap" },
  metric: { color: colors.primary, fontSize: typography.fontSize.sm, fontWeight: "700", textAlign: "center" },
  measure: { position: "absolute", width: "100%", opacity: 0, pointerEvents: "none" },
  more: { flexDirection: "row", alignItems: "center", gap: spacing.xs, minHeight: 32, alignSelf: "flex-start" },
  link: { color: colors.primary, fontSize: typography.fontSize.sm, fontWeight: "600" },
  subjects: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  chip: { maxWidth: "100%", backgroundColor: colors.skyWash, borderRadius: radius.full,
    paddingHorizontal: spacing.smPlus, paddingVertical: 6 },
  chipText: { color: colors.primaryDark, fontSize: typography.fontSize.xs, fontWeight: "600" },
}));
