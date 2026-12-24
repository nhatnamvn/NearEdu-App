import { makeStyles, useColors } from "@/shared/theme/ThemeProvider";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Avatar, Card } from "@/shared/components";
import { spacing, typography } from "@/shared/theme";
import { formatVnd } from "@/features/discovery/utils/format";
import { lessonDate } from "@/features/booking/utils/booking";
import { timeRange } from "@/features/tutor/utils/tutorDetail";
import type { SessionSummary } from "@/types/domain";

export function SessionSummaryCard({ data, profile, teaching, showNote }: {
  data: SessionSummary; profile?: (id: string) => void; teaching?: boolean; showNote?: boolean;
}) {
  const s = useStyles();
  const colors = useColors();
  const person = data.participants.find(p => p.mode === (teaching ? "learner" : "tutor"));
  const b = data.booking;
  return <Card style={s.card}>
    {person && <Pressable disabled={!profile} onPress={() => profile?.(b.tutorId)}
      accessibilityRole={profile ? "button" : undefined} style={s.row}>
      <Avatar name={person.displayName} uri={person.avatarUrl} size={50} />
      <View style={s.info}>
        <View style={s.row}>
          <Text style={s.title}>{person.displayName}</Text>
          {!teaching && person.verified && <Ionicons name="checkmark-circle" size={17} color={colors.success} accessibilityLabel="Đã xác thực" />}
        </View>
        {teaching ? <Text style={s.note}>Học viên</Text> : !!person.school && <Text style={s.note}>{person.school}</Text>}
        {!!profile && <Text style={s.link}>Xem hồ sơ ›</Text>}
      </View>
    </Pressable>}
    <View style={s.lesson}>
      <Text style={s.title}>{data.subjectName ?? "Buổi học"}</Text>
      <View style={s.row}>
        <Ionicons name="calendar-outline" size={17} color={colors.textSecondary} />
        <Text style={s.body}>{lessonDate(b.startAt)}</Text>
      </View>
      <View style={s.row}>
        <Ionicons name="time-outline" size={17} color={colors.textSecondary} />
        <Text style={s.body}>{timeRange(b).replace("–"," – ")} · {b.durationMinutes} phút</Text>
      </View>
      {(!!profile || showNote) && !!b.note && <Text style={s.note}>Ghi chú · {b.note}</Text>}
      <View style={s.row}>
        <Text style={s.price}>{formatVnd(b.quotedVnd)}</Text>
        <Text style={s.note}>Thanh toán trực tiếp</Text>
      </View>
    </View>
  </Card>;
}

const useStyles = makeStyles(colors => StyleSheet.create({
  card: { gap: spacing.smPlus, alignSelf: "stretch" },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  info: { flex: 1, gap: spacing.xs },
  lesson: { paddingTop: spacing.smPlus, borderTopWidth: 1, borderTopColor: colors.border, gap: spacing.sm },
  title: { color: colors.text, fontWeight: "700", flexShrink: 1, fontSize: typography.fontSize.md },
  body: { color: colors.text, flexShrink: 1, fontSize: typography.fontSize.sm },
  note: { color: colors.textSecondary, fontSize: typography.fontSize.sm, flexShrink: 1, lineHeight: 19 },
  link: { color: colors.primary, fontSize: typography.fontSize.sm, fontWeight: "600" },
  price: { fontSize: typography.fontSize.lg, fontWeight: "700", color: colors.primary },
}));
