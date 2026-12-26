import { makeStyles } from "@/shared/theme/ThemeProvider";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useServices } from "@/features/auth/providers/AuthProvider";
import { LessonContext } from "@/features/session/components/LessonContext";
import { useLessonMutation } from "@/features/session/hooks/useLessonMutation";
import { stamp } from "@/features/session/utils/display";
import { BottomSheet, Button, Card, Input } from "@/shared/components";
import { radius, spacing, typography } from "@/shared/theme";
import type { CancellationResponse, SessionSummary } from "@/types/domain";

type Props = { data: SessionSummary; refresh: () => Promise<void>; history: () => void; disabled: boolean; teaching?: boolean };

function CancelDialog({ data, refresh, history, disabled, teaching, close }: Props & { close: () => void }) {
  const s = useStyles();
  const { session, reputation } = useServices();
  const { busy, error, setError, send } = useLessonMutation(refresh);
  const [reason, setReason] = useState("");
  const [score, setScore] = useState<number>();
  const mode = teaching ? "tutor" : "learner";
  const other = teaching ? "học viên" : "gia sư";
  const late = !!data.lateCancellation;
  useEffect(() => {
    let active = true;
    void reputation.getMyReputation(mode).then(r => {
      if (active && r.ok) setScore(r.data.score);
    }).catch(() => {});
    return () => { active = false; };
  }, [reputation, mode]);
  const minutes = Math.max(0, Math.ceil((Date.parse(data.booking.startAt) - Date.parse(data.serverNow ?? "")) / 60000));
  function confirm() {
    if (late && !reason.trim()) return setError("Vui lòng nhập lý do hủy sát giờ.");
    void send(JSON.stringify([late, reason, data.version]), requestId => session.cancelSession({
      sessionId: data.id, expectedMode: mode, expectedVersion: data.version, requestId, expectedLate: late, reason: reason.trim() || undefined,
    }), late ? "Đã hủy và gửi lời xin thông cảm đến " + other : teaching ? "Đã hủy buổi dạy" : "Đã hủy buổi học", () => { close(); history(); });
  }
  return <BottomSheet visible title={(teaching ? "Hủy buổi dạy" : "Hủy buổi học") + (late ? " sát giờ?" : "?")} onClose={() => !busy && close()}
    footer={<View style={s.buttons}>
      <Button style={s.action} title={teaching ? "Giữ lịch dạy" : "Giữ lịch học"} variant="outline" disabled={busy} onPress={close} />
      <Button style={s.action} title="Xác nhận hủy" variant="danger" disabled={disabled || !data.canCancel}
        loading={busy} onPress={confirm} />
    </View>}>
    <LessonContext data={data} teaching={teaching} />
    {!data.canCancel ? <Text style={s.error}>Buổi học không còn được phép hủy.</Text> : late ? <>
      <View style={s.warning}>
        <Text style={s.warnTitle}><Ionicons name="warning" size={16} /> {minutes > 0 ? `Còn khoảng ${minutes} phút` : "Đã tới giờ học"} · {score === undefined ? "Hủy sát giờ" : "Uy tín " + score + "/5"}</Text>
        <Text style={s.warn}>Hủy sát giờ (dưới 5 giờ trước khi học). Bạn sẽ bị trừ 0,5 điểm uy tín nếu {other} đồng ý thông cảm, hoặc 1 điểm nếu không đồng ý.</Text>
      </View>
      <View style={s.options}>
        {["Ốm đột xuất", "Việc gia đình gấp", "Trùng lịch thi"].map(value =>
          <Pressable key={value} accessibilityRole="button" disabled={busy} onPress={() => { setReason(value); setError(""); }}
            style={[s.chip, reason === value && s.active]}><Text style={s.link}>{value}</Text></Pressable>)}
      </View>
      <Input label="Lý do hủy *" placeholder={"Nhập lý do để " + other + " hiểu tình huống của bạn…"} value={reason}
        onChangeText={value => { setReason(value); setError(""); }} multiline textAlignVertical="top"
        disabled={busy} style={s.input} />
    </> : <Text style={s.info}>Bạn hủy trước ít nhất 5 giờ nên không bị trừ điểm uy tín.</Text>}
    {!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
  </BottomSheet>;
}

export function CancellationPanel(props: Props) {
  const s = useStyles();
  const { data, refresh, disabled, teaching } = props;
  const mode = teaching ? "tutor" : "learner";
  const other = teaching ? "Học viên" : "Gia sư";
  const { session } = useServices();
  const [open, setOpen] = useState(false);
  const { busy, error, send } = useLessonMutation(refresh);
  const row = data.cancellation;
  if (row) {
    const mine = row.actorMode === mode;
    const respond = (response: CancellationResponse) => send(response, requestId => session.respondToCancellation({
      requestId, expectedMode: mode, cancellationId: row.id, expectedVersion: row.version, response,
    }), "Đã ghi nhận phản hồi", () => { void refresh(); });
    return <Card style={s.card}>
      <Text style={s.title}>{mine ? (teaching ? "Bạn đã hủy buổi dạy" : "Bạn đã hủy buổi học") : other + (row.canRespond ? " xin hủy sát giờ" : " đã hủy buổi học")}</Text>
      <Text style={s.body}>Thời điểm hủy · {stamp(row.requestedAt, data.booking.startAt)}</Text>
      {!!row.reason && <Text style={s.body}>{row.reason}</Text>}
      {row.response ? <Text style={s.info}>{row.response === "forgiven" ?
        "Đã thông cảm · Bên hủy bị trừ 0,5 điểm uy tín." : "Không thông cảm · Bên hủy bị trừ 1 điểm uy tín."}</Text> :
        row.canRespond ? <>
          <Text style={s.body}>{other} sẽ bị trừ 0,5 điểm uy tín nếu bạn thông cảm, hoặc 1 điểm nếu không. Bạn không thể đổi phản hồi.</Text>
          <View style={s.buttons}>
            <Button title="Không thông cảm" variant="outline" style={s.action} disabled={disabled || busy}
              onPress={() => void respond("not_forgiven")} />
            <Button title="Thông cảm" style={s.action} disabled={disabled} loading={busy} onPress={() => void respond("forgiven")} />
          </View>
        </> : row.late && mine ? <Text style={s.info}>Đang chờ {other.toLowerCase()} phản hồi. Chưa trừ điểm uy tín.</Text> : null}
      {!!error && <Text style={s.error}>{error}</Text>}
    </Card>;
  }
  return <>
    {data.canCancel && <Button title={teaching ? "Hủy buổi dạy" : "Hủy buổi học"} variant="ghost" labelStyle={s.error}
      disabled={disabled} onPress={() => setOpen(true)} />}
    {open && <CancelDialog {...props} close={() => setOpen(false)} />}
  </>;
}

const useStyles = makeStyles(colors => StyleSheet.create({
  card: { gap: spacing.smPlus },
  title: { fontSize: typography.fontSize.md, color: colors.text, fontWeight: "700" },
  buttons: { flexDirection: "row", gap: spacing.sm },
  action: { flex: 1, paddingHorizontal: spacing.sm },
  warning: { padding: spacing.smPlus, backgroundColor: colors.warningLight, borderRadius: radius.lg, gap: spacing.xs },
  warnTitle: { color: colors.warningDark, fontWeight: "700" },
  warn: { color: colors.warningDark, lineHeight: 21 },
  options: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  chip: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.full, padding: spacing.smPlus },
  active: { borderColor: colors.primary, backgroundColor: colors.skyWash },
  link: { color: colors.primary, fontWeight: "600" },
  input: { minHeight: 96 },
  error: { color: colors.errorDark },
  info: { backgroundColor: colors.skyWash, borderRadius: radius.md, padding: spacing.smPlus, color: colors.navy, lineHeight: 21 },
  body: { color: colors.textSecondary, lineHeight: 21 },
}));
