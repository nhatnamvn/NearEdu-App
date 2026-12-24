import { makeStyles, useColors } from "@/shared/theme/ThemeProvider";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { Avatar, Button, Card, useToast } from "@/shared/components";
import { radius, spacing } from "@/shared/theme";
import { openMaps } from "@/services/openMaps";
import { formatDistance, formatHourlyRate, formatVnd } from "@/features/discovery/utils/format";
import { lessonDate } from "@/features/booking/utils/booking";
import type { TeachingRequest } from "@/types/domain";
import { timeRange } from "../utils/tutorDetail";
import { blockMessage } from "../utils/requests";

type Props = {
  row: TeachingRequest;
  now: number;
  busy?: "accept" | "reject";
  changing: boolean;
  accept: () => void;
  reject: () => void;
  message: (target: Pick<TeachingRequest,"id" | "learnerId" | "tutorId">) => void;
};

export function TeachingRequestCard({ row, now, busy, changing, accept, reject, message }: Props) {
  const s = useStyles();
  const colors = useColors();
  const { showToast } = useToast();
  const { width, fontScale } = useWindowDimensions();
  const compact = width / fontScale < 355;
  const { learner, meetingPlace } = row;
  const hint = blockMessage(row,now);
  const distance = formatDistance(row.distanceM);
  const amount = formatVnd(row.quotedVnd);
  const rate = formatHourlyRate(row.rateSnapshotVnd);
  const money = <Text style={s.rate}>{rate}</Text>;
  return <Card style={s.card}>
    <View style={[s.line,s.spread]}>
      <Text style={s.title}>{row.subjectName}</Text>
      <Text accessibilityLabel={"Tổng học phí " + amount} style={s.fee}>{amount}</Text>
    </View>
    <View style={s.line}>
      <Avatar light size={32} name={learner.displayName} uri={learner.avatarUrl} />
      <View style={s.flex}>
        <Text style={s.name}>{learner.displayName}</Text>
        {compact && money}
      </View>
      {!compact && money}
    </View>
    <View style={s.info}>
      <View style={s.detail}>
        <Ionicons name="time-outline" size={16} color={colors.textSecondary} />
        <Text style={s.body}>{timeRange(row).replace("–"," – ")} ({row.durationMinutes} phút) · {lessonDate(row.startAt)}</Text>
      </View>
      <View style={s.detail}>
        <Ionicons name="location-outline" size={16} color={colors.primary} />
        <Text style={s.body}>{meetingPlace.label}{distance ? " · " + distance : ""}</Text>
        <Pressable accessibilityRole="link" hitSlop={6} onPress={() => {
          void openMaps(meetingPlace.point).catch(() => showToast({type:"error",title:"Không thể mở bản đồ."}));
        }}><Text style={s.link}>Mở Maps</Text></Pressable>
      </View>
      {!!meetingPlace.directionsNote && <Text style={s.extra}>{meetingPlace.directionsNote}</Text>}
      {!!row.note && <View style={s.detail}>
        <Ionicons name="create-outline" size={16} color={colors.textSecondary} />
        <Text style={[s.body,s.note]}>“{row.note}”</Text>
      </View>}
    </View>
    {!!hint && <Text style={s.warning}>{hint}</Text>}
    <View style={s.actions}>
      <Button title="Từ chối" size="sm" variant="outline" style={[s.action,s.reject]} labelStyle={[s.label,s.red]}
        loading={busy === "reject"} disabled={!!busy || !row.canReject} onPress={reject} />
      <Button title="Nhắn tin" size="sm" variant="outline" style={s.action} labelStyle={s.label}
        onPress={() => message({ id:row.id, tutorId:row.tutorId, learnerId:row.learnerId })} />
      <Button title={busy === "accept" ? "Đang nhận" : compact ? "Chấp nhận" : "✓ Chấp nhận"} size="sm"
        style={s.action} labelStyle={s.label} loading={busy === "accept"}
        disabled={busy === "reject" || changing || !row.canAccept || !!hint} onPress={accept} />
    </View>
  </Card>;
}

const useStyles = makeStyles(colors => StyleSheet.create({
  card: { padding:spacing.smPlus, gap:spacing.sm, borderRadius:radius.lg },
  line: { flexDirection:"row", alignItems:"center", gap:spacing.sm },
  spread: { justifyContent:"space-between", flexWrap:"wrap" },
  flex: { flex:1 },
  title: { fontSize:16, fontWeight:"700", color:colors.text, flexShrink:1 },
  fee: { fontSize:16, fontWeight:"700", color:colors.primary },
  rate: { fontSize:12, color:colors.textSecondary },
  name: { fontSize:14, fontWeight:"600", color:colors.text },
  info: { backgroundColor:colors.background, padding:10, borderRadius:radius.md, gap:6 },
  detail: { flexDirection:"row", gap:6, alignItems:"flex-start" },
  body: { flex:1, fontSize:13, lineHeight:18, color:colors.text },
  note: { color:colors.textSecondary },
  extra: { fontSize:13, lineHeight:18, color:colors.textSecondary, marginLeft:22 },
  link: { fontSize:12, lineHeight:18, fontWeight:"700", color:colors.primary },
  warning: { fontSize:13, color:colors.warningDark },
  actions: { flexDirection:"row", gap:6, paddingTop:2 },
  action: { flex:1, minHeight:40, paddingHorizontal:2, gap:2, borderRadius:radius.md },
  label: { fontSize:12, fontWeight:"700" },
  reject: { borderColor:colors.errorLight, backgroundColor:colors.errorLight },
  red: { color:colors.errorDark },
}));
