import { makeStyles, useColors } from "@/shared/theme/ThemeProvider";
import Ionicons from "@expo/vector-icons/Ionicons";
import { StyleSheet, Text, View } from "react-native";
import { Avatar } from "@/shared/components";
import { spacing, typography } from "@/shared/theme";
import { lessonDate } from "@/features/booking/utils/booking";
import { timeRange } from "@/features/tutor/utils/tutorDetail";
import type { SessionSummary } from "@/types/domain";

export function LessonContext({ data, teaching }: { data: SessionSummary; teaching?: boolean }) {
  const s = useStyles();
  const colors = useColors();
  const person = data.participants.find(p => p.mode === (teaching ? "learner" : "tutor"));
  return <View style={s.row}>
    <Avatar size={48} name={person?.displayName ?? (teaching ? "Học viên" : "Gia sư")} uri={person?.avatarUrl} />
    <View style={s.info}>
      <Text style={s.name}>{teaching && "Học viên · "}{person?.displayName} {!teaching && person?.verified &&
        <Ionicons name="checkmark-circle" color={colors.success} size={16} />}</Text>
      <Text style={s.subject}>{data.subjectName} · {timeRange(data.booking)}</Text>
      <Text style={s.date}>{lessonDate(data.booking.startAt)}</Text>
    </View>
  </View>;
}

const useStyles = makeStyles(colors => StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: spacing.smPlus },
  info: { flex: 1, gap: spacing.xs },
  name: { fontWeight: "700", fontSize: typography.fontSize.md, color: colors.text },
  subject: { color: colors.navy, fontWeight: "600" },
  date: { color: colors.textSecondary },
}));
