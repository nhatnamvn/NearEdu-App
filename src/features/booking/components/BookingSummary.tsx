import { makeStyles, useColors } from "@/shared/theme/ThemeProvider";
import Ionicons from "@expo/vector-icons/Ionicons";
import { StyleSheet, Text, View } from "react-native";
import { Badge, BottomSheet, Button, Card } from "@/shared/components";
import { spacing, typography } from "@/shared/theme";
import { formatHourlyRate, formatVnd } from "@/features/discovery/utils/format";
import type { BookingForm } from "../hooks/useBookingForm";
import { interval, lessonDate } from "../utils/booking";

function Line({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  const s = useStyles();
  return <View style={s.line}>
    <Text style={s.label}>{label}</Text>
    <Text style={[s.value, highlight && s.highlight]}>{value}</Text>
  </View>;
}

function Payment() {
  const s = useStyles();
  const colors = useColors();
  return <View style={s.payment}>
    <Ionicons name="cash-outline" size={18} color={colors.successDark} />
    <Text style={s.direct}>Thanh toán trực tiếp</Text>
  </View>;
}

export function BookingPriceSummary({ model }: { model: BookingForm }) {
  const s = useStyles();
  const total = model.validation?.total;
  return <Card style={s.panel}>
    <Text style={s.title}>Chi tiết học phí</Text>
    {model.profile && <Line label="Đơn giá" value={formatHourlyRate(model.profile.hourlyRateVnd)} />}
    <Line label="Thời lượng" value={model.draft.duration + " phút"} />
    <Line label="Tổng dự kiến" value={total ? formatVnd(total) : "Chưa xác định"} highlight />
    <Payment />
  </Card>;
}

export function BookingBottomActions({ model }: { model: BookingForm }) {
  const s = useStyles();
  const total = model.validation?.total;
  return <View style={s.bottom}>
    <View style={s.row}>
      <View style={s.amount}>
        <Text style={s.label}>Tổng học phí</Text>
        <Text style={s.highlight}>{total ? formatVnd(total) : "Chưa rõ"}</Text>
      </View>
      <Button size="lg" style={s.action} title="Gửi yêu cầu" disabled={!model.ready} onPress={model.review} />
    </View>
    {!!model.validation?.missing && <Text style={s.hint}>Còn thiếu: {model.validation.missing}.</Text>}
    {!total && <Text style={s.warning}>Không thể tính học phí nguyên đồng. Hãy đổi thời lượng.</Text>}
  </View>;
}

function BookingSummary({ model }: { model: BookingForm }) {
  const s = useStyles();
  const { profile, validation, created } = model;
  const selection = created ?? validation?.input;
  const total = created?.quotedVnd ?? validation?.total;
  if (!profile || !selection || !total) return null;
  const { startAt, durationMinutes, meetingPlace } = selection;
  return <View style={s.panel}>
    <Line label="Gia sư" value={profile.displayName} />
    <Line label="Môn học" value={profile.subjects.find(t => t.id === selection.subjectId)?.name ?? "Chưa rõ"} />
    <Line label="Ngày học" value={lessonDate(startAt)} />
    <Line label="Giờ học" value={interval(startAt, durationMinutes) + " · " + durationMinutes + " phút"} />
    <Line label="Địa điểm" value={meetingPlace.label} />
    {!!meetingPlace.directionsNote && <Line label="Hướng dẫn" value={meetingPlace.directionsNote} />}
    {!!selection.note && <Line label="Ghi chú" value={selection.note} />}
    <Line label="Tổng dự kiến" value={formatVnd(total)} highlight />
    <Payment />
  </View>;
}

export function BookingConfirmSheet({ model }: { model: BookingForm }) {
  const s = useStyles();
  return <BottomSheet visible title="Xác nhận đặt lịch học" onClose={model.close}
    closeOnBackdropPress={!model.sending} footer={<View style={s.row}>
      <Button variant="outline" title="Chỉnh sửa" style={s.action} disabled={model.sending} onPress={model.close} />
      <Button title="Xác nhận gửi" style={[s.action, s.send]} loading={model.sending}
        disabled={!model.ready && !model.sending} onPress={model.send} />
    </View>}>
    <BookingSummary model={model} />
  </BottomSheet>;
}

export function BookingSuccessState({ model, home, calendar }: { model: BookingForm; home: () => void; calendar: () => void }) {
  const s = useStyles();
  const colors = useColors();
  return <View style={s.success}>
    <Ionicons name="checkmark-circle" size={68} color={colors.success} />
    <Text style={s.successTitle}>Đã gửi yêu cầu đặt lịch</Text>
    <Text style={s.description}>Vui lòng chờ gia sư xác nhận yêu cầu của bạn.</Text>
    <Card style={s.receipt}>
      <Badge label="Chờ xác nhận" variant="warning" />
      <BookingSummary model={model} />
    </Card>
    <Button title="Xem lịch học" size="lg" style={s.full} onPress={calendar} />
    <Button title="Về Khám phá" variant="outline" size="lg" style={s.full} onPress={home} />
  </View>;
}

const useStyles = makeStyles(colors => StyleSheet.create({
  panel: { gap: spacing.smPlus },
  title: { fontSize: typography.fontSize.md, color: colors.text, fontWeight: "700" },
  line: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, alignItems: "center", justifyContent: "space-between" },
  label: { fontSize: typography.fontSize.sm, color: colors.textSecondary },
  value: { flexGrow: 1, flexBasis: 128, color: colors.text, fontSize: typography.fontSize.sm, fontWeight: "600", textAlign: "right" },
  highlight: { fontWeight: "700", color: colors.primary, fontSize: typography.fontSize.lg },
  payment: { flexDirection: "row", gap: spacing.sm, alignItems: "center", paddingTop: spacing.smPlus,
    borderTopWidth: 1, borderTopColor: colors.border },
  direct: { color: colors.successDark, fontSize: typography.fontSize.sm, fontWeight: "600", flexShrink: 1 },
  bottom: { gap: spacing.xs, paddingHorizontal: spacing.md, paddingVertical: spacing.smPlus,
    borderTopColor: colors.border, borderTopWidth: 1, backgroundColor: colors.surface },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.smPlus },
  amount: { flex: 1 },
  action: { flex: 1, paddingHorizontal: spacing.sm },
  send: { flex: 1.3 },
  hint: { color: colors.textSecondary, fontSize: typography.fontSize.xs },
  warning: { color: colors.warningDark, fontSize: typography.fontSize.sm },
  success: { flexGrow: 1, justifyContent: "center", alignItems: "center", padding: spacing.md, gap: spacing.md },
  successTitle: { fontSize: typography.fontSize.xl, fontWeight: "700", color: colors.text, textAlign: "center" },
  description: { textAlign: "center", fontSize: typography.fontSize.md, color: colors.textSecondary, lineHeight: 24 },
  receipt: { alignSelf: "stretch", marginVertical: spacing.sm },
  full: { alignSelf: "stretch" },
}));
