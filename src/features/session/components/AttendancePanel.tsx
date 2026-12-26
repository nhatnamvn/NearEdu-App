import { makeStyles, useColors } from "@/shared/theme/ThemeProvider";
import Ionicons from "@expo/vector-icons/Ionicons";
import { StyleSheet, Text, View } from "react-native";
import { Button, Card, ErrorState, Loading } from "@/shared/components";
import { radius, spacing, typography } from "@/shared/theme";
import { attendanceRadiusM } from "@/services/geography";
import type { SessionSummary } from "@/types/domain";
import type { AttendanceModel } from "../hooks/useAttendance";
import { sessionBadge, stamp } from "../utils/display";
import { tutorBadge } from "@/features/schedule/utils/tutorSchedule";

function Gps({ model }: { model: AttendanceModel }) {
  const s = useStyles();
  const colors = useColors();
  const { location, busy, run } = model;
  if (!location) return <Text style={s.note}>Đang kiểm tra quyền vị trí…</Text>;
  const state = location.state;
  const permission = state === "undetermined" || state === "denied" || state === "blocked";
  const issue = state === "disabled" ? "Dịch vụ vị trí đang tắt. Vui lòng bật GPS để thực hiện điểm danh." :
    state === "stale" ? "Vị trí đã cũ. Hãy lấy lại vị trí hiện tại." :
    state === "imprecise" ? "GPS chưa đủ chính xác. Hãy đến nơi thoáng hơn và thử lại." :
    state === "failed" ? "Không lấy được vị trí. Hãy kiểm tra GPS và thử lại." :
    state === "missing" ? "Không có tọa độ điểm hẹn hợp lệ." : undefined;
  if (issue && busy === "locate") return <Loading label="Đang lấy vị trí hiện tại…" />;
  if (issue) return <ErrorState variant="compact" title="Chưa thể xác định vị trí" description={issue}
    onRetry={busy || state === "missing" ? undefined : () => run("locate")} />;
  const distance = "distance" in location ? (Math.floor(location.distance * 10) / 10).toLocaleString("vi-VN") : "";
  const message = state === "blocked" ? "Hãy cho phép NearEdu truy cập vị trí khi dùng ứng dụng trong cài đặt." :
    state === "denied" ? "Bạn đã từ chối quyền vị trí. Vui lòng cấp quyền để kiểm tra khoảng cách." :
    state === "undetermined" ? "NearEdu cần vị trí hiện tại để kiểm tra khoảng cách tới điểm hẹn." :
    state === "far" ? "Bạn đang cách điểm hẹn " + distance + " m. Vui lòng di chuyển đến gần điểm hẹn để điểm danh." :
    state === "near" ? "Trong phạm vi · Cách điểm hẹn " + distance + " m." :
    "GPS đã sẵn sàng. Vị trí sẽ được lấy lại khi bạn điểm danh.";
  return <View style={s.box}>
    <Text style={[s.note, state === "far" && s.warning, state === "near" && s.success]}>{message}</Text>
    <Button variant="outline" title={permission ? (state === "blocked" ? "Mở cài đặt" : "Cấp quyền vị trí") : "Cập nhật vị trí"}
      loading={busy === "permission" || busy === "locate"} disabled={!!busy}
      leadingIcon={<Ionicons name="locate-outline" size={18} color={colors.primary} />}
      onPress={() => run(permission ? "permission" : "locate")} />
  </View>;
}

export function AttendancePanel({ data, model, disabled, teaching }: {
  data: SessionSummary; model: AttendanceModel; disabled: boolean; teaching?: boolean;
}) {
  const s = useStyles();
  const colors = useColors();
  const { record, location, busy, action, run } = model;
  const active = data.myStatus === "upcoming" || data.myStatus === "in_progress";
  const entered = !!record?.checkedInAt;
  const opens = entered ? data.checkOutOpensAt : data.checkInOpensAt;
  const label = entered ? "Check-out" : "Check-in";
  const ready = location?.state === "granted" || location?.state === "near";
  const time = (instant: string) => stamp(instant, data.booking.startAt);
  const attendanceExpired = !!data.checkOutClosesAt && !!data.serverNow && data.serverNow > data.checkOutClosesAt;
  return <Card style={s.card}>
    <View style={s.row}>
      <Ionicons name="location-outline" color={colors.primary} size={21} />
      <Text style={s.title}>{teaching ? "Check-in & Check-out (GPS)" : "Điểm danh buổi học"}</Text>
    </View>
    {record?.checkedInAt && <Text style={s.success}>✓ Đã check-in lúc {time(record.checkedInAt)}</Text>}
    {record?.checkedOutAt && <Text style={s.success}>✓ Đã check-out lúc {time(record.checkedOutAt)}</Text>}
    {active ? <>
      <Text style={s.note}>Mỗi lần điểm danh cần GPS cách điểm hẹn dưới {attendanceRadiusM} m.</Text>
      {attendanceExpired ? <Text style={s.warning}>Đã quá hạn {entered ? "check-out" : "check-in"} ({time(data.checkOutClosesAt!)}). Hãy gửi kháng cáo nếu gặp sự cố.</Text>
        : !action && opens && <Text style={s.status}>Bạn có thể {label.toLowerCase()} từ {time(opens)}{entered && data.checkOutClosesAt ? " đến " + time(data.checkOutClosesAt) : ""}.</Text>}
      {!entered && !attendanceExpired && data.checkOutOpensAt &&
        <Text style={s.note}>Check-out từ {time(data.checkOutOpensAt)}{data.checkOutClosesAt ? " đến " + time(data.checkOutClosesAt) : ""} sau khi check-in.</Text>}
      {action && <Gps model={model} />}
      <Button title={busy === "submit" ? "Đang xác nhận…" : label} loading={busy === "submit"}
        disabled={disabled || !action || !ready || (!!busy && busy !== "submit")}
        onPress={() => run("submit")} />
    </> : <Text style={s.note}>{data.myStatus === "completed" && data.state === "in_progress"
      ? (teaching ? "Bạn đã hoàn tất phần của mình. Học viên chưa check-out." : "Bạn đã hoàn tất phần của mình. Gia sư chưa check-out.")
      : (teaching ? tutorBadge(data) : sessionBadge(data)).label}</Text>}
    {!!model.failure && <Text accessibilityRole="alert" style={s.warning}>{model.failure}</Text>}
  </Card>;
}

const useStyles = makeStyles(colors => StyleSheet.create({
  card: { gap: spacing.smPlus },
  row: { flexDirection: "row", gap: spacing.sm, alignItems: "center" },
  title: { fontWeight: "700", fontSize: typography.fontSize.md, color: colors.text, flexShrink: 1 },
  box: { padding: spacing.smPlus, gap: spacing.sm, borderRadius: radius.lg, backgroundColor: colors.background },
  note: { color: colors.textSecondary, fontSize: typography.fontSize.sm, lineHeight: 20 },
  status: { color: colors.navy, fontWeight: "600" },
  success: { color: colors.successDark, fontWeight: "600" },
  warning: { color: colors.warningDark, lineHeight: 20 },
}));
