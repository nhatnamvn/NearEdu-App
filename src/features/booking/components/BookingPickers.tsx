import { makeStyles, useColors } from "@/shared/theme/ThemeProvider";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { Avatar, Card, EmptyState, ErrorState, Skeleton } from "@/shared/components";
import { radius, spacing, typography } from "@/shared/theme";
import { bookingDurations } from "@/services/bookingRules";
import type { TutorPublicProfile } from "@/types/domain";
import { formatHourlyRate } from "@/features/discovery/utils/format";
import { shortDate, timeRange } from "@/features/tutor/utils/tutorDetail";
import type { BookingForm } from "../hooks/useBookingForm";
import { interval } from "../utils/booking";

export function BookingTutorSummary({ profile }: { profile: TutorPublicProfile }) {
  const s = useStyles();
  const colors = useColors();
  return <Card style={s.tutor}>
    <Avatar name={profile.displayName} uri={profile.avatarUrl} size={58} />
    <View style={s.info}>
      <View style={s.row}>
        <Text style={s.name}>{profile.displayName}</Text>
        {profile.verified && <Ionicons name="checkmark-circle" accessibilityLabel="Đã xác thực" color={colors.success} size={17} />}
      </View>
      <Text style={s.note}>{profile.school}</Text>
      <Text style={s.price}>{formatHourlyRate(profile.hourlyRateVnd)}</Text>
    </View>
  </Card>;
}

function Choice({ label, selected, choose, wide }: {
  label: string; selected: boolean; choose: () => void; wide?: boolean;
}) {
  const s = useStyles();
  const { width, fontScale } = useWindowDimensions();
  return <Pressable accessibilityRole="radio" accessibilityState={{ checked: selected }}
    style={[s.choice, wide && s.wide, wide && width / Math.max(1, fontScale) < 380 && s.half, selected && s.active]} onPress={choose}>
    <Text style={[s.option, selected && s.white]}>{label}</Text>
  </Pressable>;
}

export function BookingSubjectPicker({ model }: { model: BookingForm }) {
  const s = useStyles();
  return <View style={s.wrap}>
    {model.profile?.subjects.map(subject => <Choice key={subject.id} label={subject.name}
      selected={model.draft.subjectId === subject.id} choose={() => model.update({ subjectId: subject.id })} />)}
  </View>;
}

export function BookingSchedule({ model }: { model: BookingForm }) {
  const s = useStyles();
  const colors = useColors();
  const { draft, calendar, update, times } = model;
  const selected = calendar.days?.find(day => day.date === draft.date);
  return <>
    <View style={s.section}>
      <Text style={s.title}>Chọn ngày học</Text>
      {calendar.error ? <ErrorState variant="compact" title="Không tải được lịch" description={calendar.error} onRetry={calendar.reload} />
        : !calendar.days ? <Skeleton height={68} /> :
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.days}>
            {calendar.days.map(day => {
              const active = day.date === draft.date;
              const empty = !day.times.length;
              const today = day.date === calendar.today;
              return <Pressable key={day.date} accessibilityRole="radio" accessibilityState={{ checked: active }}
                style={[s.day, today && s.today, active && s.active, empty && !active && s.unavailable]}
                onPress={() => { if (!active) update({ date: day.date, startAt: "" }); }}>
                <Text style={[s.dayTitle, empty && s.muted, active && s.white]}>{today ? "Hôm nay" : day.label}</Text>
                <Text style={[s.dayValue, empty && s.muted, active && s.white]}>{shortDate(day.date)}</Text>
                {empty && <Text style={[s.muted, active && s.white]}>Hết giờ</Text>}
              </Pressable>;
            })}
          </ScrollView>}
    </View>
    <Card style={s.panel}>
      <Text style={s.title}>Chọn giờ học</Text>
      <Text style={s.label}>Thời lượng</Text>
      <View style={s.wrap}>{bookingDurations.map(duration =>
        <Choice key={duration} wide label={duration + " phút"} selected={draft.duration === duration}
          choose={() => update({ duration })} />)}
      </View>
      <Text style={s.label}>Giờ bắt đầu · UTC+7</Text>
      {!calendar.days ? <Text style={s.note}>{calendar.error ? "Hãy tải lại lịch để chọn giờ." : "Đang kiểm tra giờ trống…"}</Text>
        : !calendar.days.some(d => d.times.length) || (selected && !times.length) ?
          <EmptyState variant="compact" title="Không còn giờ trống phù hợp" description="Hãy thử đổi ngày hoặc thời lượng."
            icon={<Ionicons name="calendar-outline" size={22} color={colors.primary} />} />
        : !selected ? <Text style={s.note}>Chọn một ngày còn trống để xem giờ bắt đầu.</Text> : <>
          <Text style={s.note}>Khung rảnh: {selected.slots.map(timeRange).join("  ·  ")}</Text>
          <View style={s.wrap}>
            {times.map(startAt => <Choice key={startAt} label={interval(startAt, draft.duration).slice(0, 5)}
              selected={startAt === draft.startAt} choose={() => update({ startAt })} />)}
          </View>
          {times.includes(draft.startAt) && <View style={s.row}>
            <Ionicons name="checkmark-circle" size={18} color={colors.success} />
            <Text style={s.match}>{interval(draft.startAt, draft.duration)} · {draft.duration} phút</Text>
          </View>}
        </>}
    </Card>
  </>;
}

const useStyles = makeStyles(colors => StyleSheet.create({
  tutor: { flexDirection: "row", alignItems: "center", gap: spacing.smPlus },
  info: { flex: 1, gap: spacing.xs },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  name: { color: colors.text, fontSize: typography.fontSize.md, fontWeight: "700", flexShrink: 1 },
  price: { fontSize: typography.fontSize.sm, fontWeight: "700", color: colors.primary },
  title: { fontSize: typography.fontSize.md, fontWeight: "700", color: colors.text },
  label: { fontSize: typography.fontSize.sm, fontWeight: "600", color: colors.text },
  note: { color: colors.textSecondary, fontSize: typography.fontSize.sm, lineHeight: 20 },
  panel: { gap: spacing.smPlus },
  section: { gap: spacing.sm },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  choice: { maxWidth: "100%", minHeight: 44, justifyContent: "center", alignItems: "center",
    paddingVertical: spacing.xs, paddingHorizontal: spacing.smPlus, backgroundColor: colors.surface,
    borderColor: colors.border, borderWidth: 1, borderRadius: radius.full },
  wide: { paddingHorizontal: spacing.xs, flexBasis: 68, flexGrow: 1, borderRadius: radius.lg },
  half: { minWidth: "45%" },
  option: { color: colors.text, fontSize: typography.fontSize.xs, fontWeight: "600", textAlign: "center" },
  days: { gap: spacing.sm },
  day: { minWidth: 76, minHeight: 68, gap: 2, padding: spacing.sm, alignItems: "center", justifyContent: "center",
    backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.lg },
  today: { borderColor: colors.primary, backgroundColor: colors.skyWash },
  dayTitle: { color: colors.textSecondary, fontSize: typography.fontSize.xs },
  dayValue: { color: colors.text, fontSize: typography.fontSize.md, fontWeight: "700" },
  unavailable: { backgroundColor: colors.background },
  muted: { color: colors.textSecondary, fontSize: typography.fontSize.xs },
  active: { backgroundColor: colors.primaryAction, borderColor: colors.primary },
  white: { color: colors.white },
  match: { color: colors.successDark, fontSize: typography.fontSize.sm, fontWeight: "600", flexShrink: 1 },
}));
