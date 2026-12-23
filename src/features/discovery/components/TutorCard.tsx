import { makeStyles, useColors } from "@/shared/theme/ThemeProvider";
import Ionicons from "@expo/vector-icons/Ionicons";
import { StyleSheet, Text, View } from "react-native";
import { Avatar, Button, Card, IconButton } from "@/shared/components";
import { radius, shadows, spacing, typography } from "@/shared/theme";
import type { TutorSummary } from "@/types/domain";
import { prioritySubjects } from "../utils/filters";
import { formatDistance, formatHourlyRate, formatRating } from "../utils/format";

export type TutorActions = {
  onMessage: (id: string) => void;
  onProfile: (id: string) => void;
};

type Props = TutorActions & {
  tutor: TutorSummary;
  onClose?: () => void;
  subjectIds?: readonly string[];
  reasons?: readonly { description: string }[];
  group?: { index: number; size: number; step: (delta: number) => void };
};

export function TutorCard({ tutor, onMessage, onProfile, onClose, group, subjectIds = [], reasons }: Props) {
  const s = useStyles();
  const colors = useColors();
  const { tutorId, ratingAverage, ratingCount, displayName } = tutor;
  const distance = formatDistance(tutor.distanceM);
  const subjects = prioritySubjects(tutor.subjects, subjectIds);
  const extra = tutor.subjects.length - subjects.length;
  return <Card style={[s.card, !!onClose && s.sheet]}>
    {group ? <View style={s.pager}>
      <IconButton style={s.arrow} accessibilityLabel="Gia sư trước" onPress={() => group.step(-1)}
        icon={<Ionicons name="chevron-back" size={18} color={colors.primary} />} />
      <Text style={s.rating}>{group.index + 1}/{group.size}</Text>
      <IconButton style={s.arrow} accessibilityLabel="Gia sư tiếp theo" onPress={() => group.step(1)}
        icon={<Ionicons name="chevron-forward" size={18} color={colors.primary} />} />
    </View> : !!onClose && <View style={s.handle} />}
    <View style={s.row}>
      <Avatar name={displayName} uri={tutor.avatarUrl} size={56} />
      <View style={s.info}>
        <View style={s.nameRow}>
          <Text style={s.name} numberOfLines={1}>{displayName}</Text>
          {tutor.verified && <Ionicons name="checkmark-circle" accessibilityLabel="Đã xác minh" color={colors.success} size={17} />}
        </View>
        <Text style={s.detail} numberOfLines={2}>{tutor.school}</Text>
        <View style={s.stats}>
          {ratingAverage !== null && ratingCount > 0 ? <>
            <Text style={s.rating}>{formatRating(ratingAverage)}</Text>
            <Ionicons name="star" color={colors.warning} size={13} />
            <Text accessibilityLabel={ratingCount + " đánh giá"} style={s.detail}>({ratingCount})</Text>
          </> : <Text style={s.detail}>Chưa có đánh giá</Text>}
          {!!distance && <Text style={s.detail}>· {distance}</Text>}
        </View>
      </View>
      {onClose && <IconButton style={s.close} accessibilityLabel="Đóng thẻ gia sư" onPress={onClose}
        icon={<Ionicons name="close" size={20} color={colors.textSecondary} />} />}
    </View>
    <View style={s.rateRow}>
      <Text style={s.subjects}>{subjects.map(t => t.name).join(", ")}{extra > 0 ? " +" + extra : ""}</Text>
      <Text style={s.price}>{formatHourlyRate(tutor.hourlyRateVnd)}</Text>
    </View>
    {!!reasons?.length && <View style={s.reason}>
      <Ionicons name="sparkles" size={16} color={colors.aiAccent} />
      <Text style={s.reasonText}><Text style={s.strong}>Lý do gợi ý: </Text>{reasons.map(r => r.description).join(" ")}</Text>
    </View>}
    <View style={s.buttons}>
      <Button title="Nhắn tin" size="sm" variant="outline" style={s.button} labelStyle={s.buttonText}
        onPress={() => onMessage(tutorId)} />
      <Button title="Xem hồ sơ" size="sm" style={s.button} labelStyle={s.buttonText}
        onPress={() => onProfile(tutorId)} />
    </View>
  </Card>;
}

const useStyles = makeStyles(colors => StyleSheet.create({
  card: { gap: spacing.sm, ...shadows.card, elevation: 1 },
  sheet: { borderTopLeftRadius: radius.xxl, borderTopRightRadius: radius.xxl, borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0, paddingTop: spacing.sm, borderWidth: 0 },
  pager: { flexDirection: "row", alignSelf: "center", alignItems: "center", gap: spacing.sm, marginVertical: -spacing.xs },
  arrow: { minWidth: 44, minHeight: 36 },
  reason: { flexDirection: "row", gap: spacing.sm, backgroundColor: colors.skyWash, padding: spacing.sm, borderRadius: radius.lg },
  reasonText: { flex: 1, fontSize: typography.fontSize.sm, lineHeight: 20, color: colors.navy },
  strong: { fontWeight: "700", color: colors.primary },
  handle: { width: spacing.xlPlus, height: spacing.xs, backgroundColor: colors.border, alignSelf: "center", borderRadius: radius.full },
  row: { flexDirection: "row", alignItems: "flex-start", gap: spacing.smPlus },
  nameRow: { flexDirection: "row", gap: spacing.xs, alignItems: "center" },
  info: { flex: 1, gap: spacing.xs },
  name: { color: colors.text, fontWeight: typography.fontWeight.bold, fontSize: typography.fontSize.md, flexShrink: 1 },
  detail: { color: colors.textSecondary, fontSize: typography.fontSize.sm },
  rating: { color: colors.text, fontWeight: "700", fontSize: typography.fontSize.sm },
  stats: { flexDirection: "row", alignItems: "center", gap: spacing.xs, flexWrap: "wrap" },
  close: { minHeight: 40, minWidth: 40, marginTop: -spacing.sm, marginRight: -spacing.sm, marginLeft: -spacing.sm },
  rateRow: { backgroundColor: colors.background, borderRadius: radius.lg, flexDirection: "row", flexWrap: "wrap",
    alignItems: "center", gap: spacing.sm, paddingVertical: spacing.xs, paddingHorizontal: spacing.sm },
  subjects: { flexGrow: 1, flexShrink: 1, flexBasis: 126, fontSize: typography.fontSize.sm, color: colors.text },
  price: { flexShrink: 0, marginLeft: "auto", color: colors.primary, fontSize: typography.fontSize.sm, fontWeight: "700" },
  buttons: { flexDirection: "row", gap: spacing.sm },
  button: { flex: 1, paddingHorizontal: spacing.xs, minHeight: 42 },
  buttonText: { fontSize: typography.fontSize.sm, fontWeight: "600" },
}));
