import { makeStyles } from "@/shared/theme/ThemeProvider";
import { useEffect, useState } from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import { useServices } from "@/features/auth/providers/AuthProvider";
import { reviewDate } from "@/features/tutor/utils/tutorDetail";
import { stamp } from "@/features/session/utils/display";
import { Badge, BottomSheet, Button, Card, ErrorState, Loading } from "@/shared/components";
import { spacing } from "@/shared/theme";
import type { Appeal, SessionSummary } from "@/types/domain";
import { appealStatus, reasonLabels } from "./reasons";

function CaseSheet({ id, data, close }: { id: string; data: SessionSummary; close: () => void }) {
  const s = useStyles();
  const { appeal } = useServices();
  const [value, setValue] = useState<Appeal>();
  const [error, setError] = useState("");
  const [attempt, retry] = useState(0);
  const owner = data.participants.find(p => p.mode === "tutor")?.userId;
  useEffect(() => {
    let current = true;
    setError("");
    void appeal.getAppealDetail(id).then(result => {
      if (!current) return;
      if (!result.ok) return setError(result.error.message);
      const row = result.data.appeal;
      if (row.id !== id || row.sessionId !== data.id || row.reporterId !== owner ||
        (row.reporterMode && row.reporterMode !== "tutor")) return setError("Không tìm thấy yêu cầu.");
      setValue(row);
    }).catch(() => { if (current) setError("Không tải được yêu cầu."); });
    return () => { current = false; };
  }, [appeal, id, data.id, owner, attempt]);
  return <BottomSheet visible title="Chi tiết yêu cầu" onClose={close}>
    {error ? <ErrorState variant="compact" title={error} onRetry={() => retry(n => n + 1)} /> : !value ? <Loading /> : <>
      <Text style={s.title}>{reasonLabels[value.reason]} · {appealStatus[value.status]}</Text>
      <Text style={s.body}>{reviewDate(value.submittedAt)} · {stamp(value.submittedAt, value.submittedAt)}</Text>
      <Text selectable style={s.body}>{value.description}</Text>
      <Text style={s.body}>Minh chứng ({value.evidence.length})</Text>
      {value.evidence.map(e => e.localUri ? <Evidence key={e.id} uri={e.localUri} /> :
        <Text key={e.id} style={s.body}>Ảnh lưu trên hệ thống, chưa có bản xem trên máy.</Text>)}
      {!!value.decisionReason && <Text style={s.body}>{value.decisionReason}</Text>}
    </>}
  </BottomSheet>;
}

function Evidence({ uri }: { uri: string }) {
  const s = useStyles();
  const [failed, setFailed] = useState(false);
  return failed ? <Text style={s.body}>Ảnh không còn trên máy.</Text> :
    <Image source={{ uri }} style={s.photo} resizeMode="contain" onError={() => setFailed(true)} />;
}

export function TutorAppeals({ data }: { data: SessionSummary }) {
  const s = useStyles();
  const [selected, select] = useState<string>();
  return <>
    {data.myAppeals?.map(a => <Card style={s.card} key={a.id}>
      <Text style={s.title}>Đã gửi kháng cáo · {reasonLabels[a.reason]}</Text>
      <View style={s.badge}><Badge label={appealStatus[a.status]}
        variant={a.status === "pending" ? "warning" : a.status === "approved" ? "success" : "danger"} /></View>
      {!!a.decisionReason && <Text style={s.body}>{a.decisionReason}</Text>}
      <Button title="Xem yêu cầu" variant="ghost" onPress={() => select(a.id)} />
    </Card>)}
    {selected && data.myAppeals?.some(a => a.id === selected) &&
      <CaseSheet key={selected} id={selected} data={data} close={() => select(undefined)} />}
  </>;
}
const useStyles = makeStyles(colors => StyleSheet.create({
  title: { color: colors.text, fontWeight: "700" },
  body: { color: colors.textSecondary, lineHeight: 21 },
  photo: { height: 200, width: "100%" },
  card: { gap: spacing.sm },
  badge: { alignSelf: "flex-start" },
}));
