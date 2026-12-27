import { makeStyles, useColors } from "@/shared/theme/ThemeProvider";
import { messageBooking } from "@/features/chat/navigation";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Avatar, Badge, Button, Card } from "@/shared/components";
import { spacing, typography } from "@/shared/theme";
import { formatVnd } from "@/features/discovery/utils/format";
import { appealStatus, reasonLabels } from "@/features/appeal/reasons";
import { stamp } from "@/features/session/utils/display";
import type { LearnerLesson, ScheduleTab } from "@/types/domain";
import { actions, status, when } from "../utils/schedule";

export type ScheduleNavigation = {
  explore: () => void;
  detail: (sessionId: string) => void;
  appeal: (sessionId: string) => void;
  profile: (tutorId: string) => void;
  rebook: (params: { tutorId: string; subjectId: string }) => void;
};

type Props = {
  row: LearnerLesson;
  tab: ScheduleTab;
  now: number;
  navigation: ScheduleNavigation;
  withdraw: (row: LearnerLesson) => void;
  review: (sessionId: string) => void;
};

const appealLabels = { pending: "Đang chờ xử lý", approved: "Đã duyệt", rejected: "Bị từ chối" };

function Info({ icon, text }: { icon: keyof typeof Ionicons.glyphMap; text: string }) {
  const s = useStyles();
  const colors = useColors();
  return <View style={s.info}>
    <Ionicons name={icon} size={17} color={colors.textSecondary} />
    <Text style={s.text}>{text}</Text>
  </View>;
}

export function LessonFacts({row,now,showNote}: {
  row: Pick<LearnerLesson,"startAt"|"endAt"|"durationMinutes"|"meetingPlace"|"note"|"quotedVnd">;
  now: number; showNote?: boolean;
}) {
  const s = useStyles();
  const colors = useColors();
  const { day, time } = when(row,now);
  const { meetingPlace } = row;
  return <>
      <Info icon="calendar-outline" text={day} />
      <Info icon="time-outline" text={time} />
      <Info icon="location-outline" text={meetingPlace.label} />
      {!!meetingPlace.directionsNote && <Info icon="navigate-outline" text={meetingPlace.directionsNote} />}
      {showNote && !!row.note && <Info icon="document-text-outline" text={row.note} />}
      <View style={s.info}>
        <Ionicons name="cash-outline" color={colors.successDark} size={17} />
        <Text style={s.text}><Text style={s.price}>{formatVnd(row.quotedVnd)}</Text>
          <Text style={s.caption}> · Thanh toán trực tiếp</Text>
        </Text>
      </View>
  </>;
}

export function ScheduleCard({ row, tab, now, navigation, withdraw, review }: Props) {
  const s = useStyles();
  const colors = useColors();
  const { tutor, session } = row;
  const badge = status(row, now);
  const allowed = actions(row);
  const chat = () => messageBooking(row.id);
  return <Card style={s.card}>
    <View style={s.titleRow}>
      <Text style={s.title}>{row.subjectName}</Text>
      <Badge variant={badge.variant} label={badge.label} />
    </View>
    <Pressable accessibilityRole="button" accessibilityLabel={"Xem hồ sơ gia sư " + tutor.displayName}
      onPress={() => navigation.profile(row.tutorId)} style={s.teacher}>
      <Avatar name={tutor.displayName} uri={tutor.avatarUrl} size={38} />
      <Text style={s.name}>{tutor.displayName}</Text>
      {tutor.verified && <Ionicons name="checkmark-circle" accessibilityLabel="Đã xác thực" size={17} color={colors.success} />}
    </Pressable>
    <View style={s.details}>
      <LessonFacts row={row} now={now} showNote={tab === "pending"} />
      {!!session?.attendance.checkedInAt && (
        <Text style={{ color: colors.successDark }}>
          ✓ Đã check-in lúc {stamp(session.attendance.checkedInAt, row.startAt)}
          {session.myStatus === "completed" && session.attendance.checkedOutAt
            ? " · Check-out " + stamp(session.attendance.checkedOutAt, row.startAt)
            : ""}
        </Text>
      )}
      {!!badge.hint && <Text style={s.hint}>{badge.hint}</Text>}
      {!!session?.cancellationReason && <Info icon="chatbox-ellipses-outline" text={"Lý do hủy: " + session.cancellationReason} />}
      {session?.myAppeals?.length ? session.myAppeals.map(a => (
        <Info key={a.id} icon="flag-outline"
          text={`Đã gửi kháng cáo (${reasonLabels[a.reason]}) · ${appealStatus[a.status]}`} />
      )) : !!session?.appealStatus && <Info icon="flag-outline" text={(session.absentMode ? "Báo vắng · " : "Kháng cáo · ") + appealLabels[session.appealStatus]} />}
    </View>
    <View style={s.actions}>
      {allowed.withdraw && <Button title="Rút yêu cầu" variant="outline" style={[s.action, s.danger]}
        labelStyle={s.red} onPress={() => withdraw(row)} />}
      {tab !== "history" && <Button title="Nhắn tin" variant="outline" style={s.action}
        labelStyle={s.buttonText} onPress={chat} />}
      {tab === "upcoming" && session && <Button title="Xem chi tiết" style={s.action}
        labelStyle={s.buttonText} onPress={() => navigation.detail(session.id)} />}
      {allowed.rebook && <Button title="Đặt lại" variant="outline" style={s.action}
        labelStyle={s.buttonText} onPress={() => allowed.rebook && navigation.rebook(allowed.rebook)} />}
      {allowed.review && <Button title="Viết đánh giá" style={s.action} labelStyle={s.buttonText}
        onPress={() => allowed.review && review(allowed.review)} />}
      {!!allowed.reviewed && session && <Button title={"Xem đánh giá (" + allowed.reviewed + "★)"} variant="ghost"
        style={s.action} labelStyle={s.reviewed} onPress={() => review(session.id)} />}
      {allowed.explore && <Button title="Tìm gia sư khác" variant="outline" labelStyle={s.buttonText} onPress={navigation.explore} />}
    </View>
    {tab === "history" && session && <Button title="Xem chi tiết" variant="ghost" labelStyle={s.buttonText}
      onPress={() => navigation.detail(session.id)} />}
  </Card>;
}

const useStyles = makeStyles(colors => StyleSheet.create({
  card: { gap: spacing.smPlus },
  titleRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: spacing.sm, justifyContent: "space-between" },
  title: { fontWeight: "700", fontSize: typography.fontSize.lg, color: colors.text, maxWidth: "100%" },
  teacher: { flexDirection: "row", alignItems: "center", gap: spacing.sm, minHeight: 44 },
  name: { fontWeight: "600", fontSize: typography.fontSize.md, color: colors.text, flexShrink: 1 },
  details: { gap: spacing.sm },
  info: { flexDirection: "row", alignItems: "flex-start", gap: spacing.sm },
  text: { flex: 1, fontSize: typography.fontSize.sm, color: colors.text, lineHeight: 19 },
  price: { color: colors.text, fontWeight: "700" },
  caption: { color: colors.textSecondary, fontSize: typography.fontSize.xs },
  hint: { fontSize: typography.fontSize.sm, color: colors.warningDark },
  actions: { flexDirection: "row", flexWrap: "wrap", justifyContent: "flex-end", alignItems: "center",
    gap: spacing.sm, paddingTop: spacing.smPlus, borderTopColor: colors.border, borderTopWidth: 1 },
  action: { flexGrow: 1, flexBasis: 110, paddingHorizontal: spacing.xs },
  buttonText: { fontSize: typography.fontSize.sm },
  danger: { borderColor: colors.error },
  red: { color: colors.errorDark, fontSize: typography.fontSize.sm },
  reviewed: { flexShrink: 1, color: colors.successDark, fontSize: typography.fontSize.sm, fontWeight: "600" },
}));

export { useStyles as useScheduleStyles };
