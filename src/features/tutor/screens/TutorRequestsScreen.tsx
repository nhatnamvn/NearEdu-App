import { makeStyles, useColors } from "@/shared/theme/ThemeProvider";
import { NotificationBell } from "@/features/notifications/NotificationBell";
import { messageBooking } from "@/features/chat/navigation";
import Ionicons from "@expo/vector-icons/Ionicons";
import { ActivityIndicator,Platform, FlatList, StyleSheet, Text, View } from "react-native";
import { Card, EmptyState, ErrorState, Header, Loading, ScreenContainer, Switch } from "@/shared/components";
import { radius, spacing } from "@/shared/theme";
import { TeachingRequestCard } from "../components/TeachingRequestCard";
import { RejectRequestDialog } from "../components/RejectRequestDialog";
import { useTutorRequests } from "../hooks/useTutorRequests";

export default function TutorRequestsScreen() {
  const s = useStyles();
  const colors = useColors();
  const model = useTutorRequests();
  const { page, error, loading, busy, changing, rejecting } = model;
  const receiving = page?.accepting && !page.restricted;
  const failure = error ? <ErrorState variant={page ? "compact" : "fullscreen"}
    title="Không tải được yêu cầu dạy" description={error} onRetry={model.refresh} /> : null;
  return <ScreenContainer padding={0} edges={["left","right"]}>
    <Header mode="tutor" title="Yêu cầu dạy" style={s.header} actions={
      <NotificationBell />} />
    {!page ? failure ?? <Loading label="Đang tải yêu cầu dạy…" /> : <>
      <View style={s.bar}>
        <View style={[s.dot,{ backgroundColor:receiving ? colors.success : colors.textDisabled }]} />
        <Text style={s.status}>{receiving ? "Đang nhận lớp" : "Tạm ngừng nhận lớp"}</Text>
        {changing && <ActivityIndicator color={colors.primary} size="small" />}
        <Switch style={Platform.OS === "ios" ? { top: 8 } : undefined} value={!!receiving} accessibilityLabel="Bật hoặc tắt nhận lớp"
          disabled={page.restricted || changing || Object.keys(busy).length > 0}
          trackColor={{true:colors.successAction}} onValueChange={model.toggle} />
      </View>
      <FlatList data={page.items} keyExtractor={row => row.id} contentContainerStyle={s.content}
        onRefresh={model.refresh} refreshing={loading === "refresh"} onEndReachedThreshold={0.3} onEndReached={model.more}
        ListHeaderComponent={<View style={s.head}>
          <View style={s.stats}>
            <Card style={s.stat}><Text style={s.number}>{page.counts.pending}</Text><Text style={s.label}>Chờ duyệt</Text></Card>
            <Card style={s.stat}><Text style={s.number}>{page.counts.taught}</Text><Text style={s.label}>Đã dạy</Text></Card>
          </View>
          {page.restricted ? <Text style={s.notice}>Uy tín gia sư đang bị hạn chế. Bạn tạm ngừng nhận lớp đến đầu tháng sau.</Text> :
            !receiving && <Text style={s.notice}>Bạn đang tạm ngừng nhận lớp.</Text>}
          {failure}
        </View>}
        renderItem={({item}) => <TeachingRequestCard row={item} now={model.now} busy={busy[item.id]}
          changing={changing || !receiving} accept={() => void model.decide(item)}
          reject={() => model.openReject(item)} message={() => messageBooking(item.id)} />}
        ListEmptyComponent={!error ? <EmptyState title="Chưa có yêu cầu dạy"
          icon={<Ionicons name="file-tray-outline" size={32} color={colors.primary} />}
          description="Các yêu cầu đặt lịch từ học viên sẽ xuất hiện tại đây." /> : undefined}
        ListFooterComponent={loading === "more" ? <ActivityIndicator color={colors.primary} /> : undefined} />
      {rejecting && <RejectRequestDialog key={rejecting.id} row={rejecting} busy={!!busy[rejecting.id]}
        close={model.closeReject} confirm={reason => void model.decide(rejecting,reason)} />}
    </>}
  </ScreenContainer>;
}

const useStyles = makeStyles(colors => StyleSheet.create({
  header: { paddingLeft:spacing.md, paddingRight:spacing.smPlus, minHeight:60 },
  bar: { flexDirection:"row", alignItems:"center", paddingHorizontal:spacing.md, minHeight:48,
  gap:spacing.sm, backgroundColor:colors.surface, borderBottomWidth:1, borderColor:colors.border },
  dot: { width:10, height:10, borderRadius:radius.full },
  status: { flex:1, color:colors.text, fontWeight:"700", fontSize:14 },
  content: { flexGrow:1, paddingHorizontal:spacing.md, paddingVertical:spacing.smPlus, gap:10 },
  head: { gap:10 },
  stats: { flexDirection:"row", gap:10 },
  stat: { flex:1, paddingVertical:spacing.sm, paddingHorizontal:spacing.smPlus, alignItems:"center", gap:2, borderRadius:radius.md },
  number: { fontSize:18, fontWeight:"700", color:colors.text, fontVariant:["tabular-nums"] },
  label: { color:colors.textSecondary, fontSize:12 },
  notice: { color:colors.warningDark, fontSize:13, lineHeight:19 },
}));
