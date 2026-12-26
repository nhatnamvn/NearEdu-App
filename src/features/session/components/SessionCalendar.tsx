import { makeStyles, useColors } from "@/shared/theme/ThemeProvider";
import Ionicons from "@expo/vector-icons/Ionicons";
import * as Calendar from "expo-calendar";
import * as SecureStore from "expo-secure-store";
import { useEffect, useRef, useState } from "react";
import { Alert, Linking, Platform, StyleSheet, Text, View } from "react-native";
import { Button, Card, useToast } from "@/shared/components";
import { spacing, typography } from "@/shared/theme";
import type { SessionSummary } from "@/types/domain";
import { requestId } from "@/features/auth/utils/validation";
import { useServices } from "@/features/auth/providers/AuthProvider";
import { calendarKey, eventDetails, recoverEvent, saveOnce } from "../utils/calendar";

async function writeEvent(key:string, data: SessionSummary, mode: "learner" | "tutor") {
  const items = await Calendar.getCalendars(Calendar.EntityTypes.EVENT);
  const writable = items.filter(c => c.allowsModifications && c.isVisible !== false);
  let calendar = writable.find(c => c.isPrimary) ?? writable[0];
  const details = eventDetails(data,mode);
  // Persist an opaque correlation marker before crossing the native write boundary.
  const pendingKey=key+".pending";
  const pending=await SecureStore.getItemAsync(pendingKey);
  if (pending) return recoverEvent(items,details.startDate,details.endDate,pending);
  if (!calendar && Platform.OS === "android") {
    const confirmed = await new Promise<boolean>(resolve => {
      Alert.alert(
        "Tạo lịch NearEdu?",
        "Thiết bị chưa có lịch khả dụng. Bạn có muốn tạo lịch NearEdu trên thiết bị để lưu các buổi học và buổi dạy không?",
        [
          {
            text: "Để sau",
            style: "cancel",
            onPress: () => resolve(false),
          },
          {
            text: "Tạo lịch",
            onPress: () => resolve(true),
          },
        ],
        { cancelable: false }
      );
    });

    if (!confirmed) throw Error("calendar-cancelled");

    const latest = await Calendar.getCalendars(
      Calendar.EntityTypes.EVENT
    );

    const available = latest.filter(
      c => c.allowsModifications && c.isVisible !== false
    );

    calendar = available.find(c => c.isPrimary) ?? available[0];

    if (!calendar) {
      calendar = await Calendar.createCalendar({
        title: "NearEdu",
        name: "NearEdu",
        color: "#2563EB",
        entityType: Calendar.EntityTypes.EVENT,
        source: {
          name: "NearEdu",
          type: "LOCAL",
          isLocalAccount: true,
        },
        ownerAccount: "NearEdu",
        accessLevel: Calendar.CalendarAccessLevel.OWNER,
        isVisible: true,
        isSynced: true,
      });
    }
  }

  if (!calendar) throw Error("no-calendar");


  const notes="NearEdu · "+requestId();
  const calName = calendar.title || calendar.name || "Lịch mặc định";
  const proceed = await new Promise<boolean>(resolve => {
    Alert.alert(
      "Lưu vào Lịch thiết bị",
      `Lưu buổi học vào lịch "${calName}" và nhắc trước 30 phút?`,
      [
        { text: "Hủy", style: "cancel", onPress: () => resolve(false) },
        { text: "Lưu vào Lịch", onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
  if (!proceed) throw Error("calendar-cancelled");
  await SecureStore.setItemAsync(pendingKey,notes);
  const saved = await calendar.createEvent({
    ...details,
    notes,
    alarms: [
      {
        relativeOffset: -30,
        method: Calendar.AlarmMethod.ALERT,
      },
    ],
  });
  return `${saved.id}|${calName}`;
  }

export function SessionCalendar({ data, mode = "learner" }: { data: SessionSummary; mode?: "learner" | "tutor" }) {
  const owner = data.participants.find(p => p.mode === mode);
  if (!owner) return null;
  const key = calendarKey(data, owner.userId);
  return <CalendarAction key={key} data={data} mode={mode} storageKey={key} />;
}

function CalendarAction({data,mode,storageKey:key}: { data: SessionSummary; mode: "learner" | "tutor"; storageKey: string }) {
  const { session } = useServices();
  const s = useStyles();
  const colors = useColors();
  const saving = useRef(false);
  const mounted = useRef(false);
  const [saved, setSaved] = useState(!!data.calendarSaved);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [blocked, setBlocked] = useState(false);
  const { showToast } = useToast();
  useEffect(() => {
    if (data.calendarSaved) setSaved(true);
  }, [data.calendarSaved]);
  useEffect(() => {
    let active = true;
    mounted.current = true;
    SecureStore.getItemAsync(key).then(id => { if (active) setSaved(!!id || !!data.calendarSaved); })
      .catch(() => { if (active && !data.calendarSaved) setMessage("Không đọc được trạng thái lịch trên máy."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; mounted.current = false; };
  }, [key, data.calendarSaved]);

  async function save() {
    if (loading || saved || saving.current) return;
    saving.current = true;
    setLoading(true);
    setMessage("");
    try {
      let permission = await Calendar.getCalendarPermissions();
      if (!mounted.current) return;
      if (!permission.granted && permission.canAskAgain) permission = await Calendar.requestCalendarPermissions();
      if (!mounted.current) return;
      if (!permission.granted) {
        setBlocked(!permission.canAskAgain);
        setMessage("Vui lòng cấp quyền Lịch để lưu buổi học.");
        return;
      }
      setBlocked(false);
      let savedName = "";
      await saveOnce(key, () => SecureStore.getItemAsync(key), async () => {
        const result = await writeEvent(key, data, mode);
        if (result && result.includes("|")) {
          const [id, name] = result.split("|", 2);
          savedName = name;
          return id;
        }
        return result;
      },
        async id => {
          await SecureStore.setItemAsync(key,id);
          await SecureStore.deleteItemAsync(key+".pending").catch(()=>undefined);
          await session.markCalendarSaved?.(data.id).catch(()=>undefined);
        });
      if (!mounted.current) return;
      setSaved(true);
      showToast({ type: "success", title: savedName ? `Đã lưu vào lịch "${savedName}"` : "Đã lưu vào Lịch" });
    } catch (error) {
      if (!mounted.current) return;
      if (error instanceof Error && error.message === "calendar-cancelled") return;
      setMessage(error instanceof Error && error.message === "no-calendar" ?
        "Chưa có lịch cho phép ghi trên máy." : error instanceof Error && error.message==="unconfirmed" ?
        "Chưa tìm thấy sự kiện đã yêu cầu. Hãy kiểm tra Lịch trên máy trước khi thử đồng bộ lại." : "Chưa xác nhận được việc lưu lịch. Hãy kiểm tra Lịch trên máy rồi thử lại.");
    } finally { saving.current = false; if (mounted.current) setLoading(false); }
  }
  return <Card style={s.card}>
    <View style={s.row}>
      <Ionicons name="calendar-outline" size={21} color={colors.primary} />
      <Text style={s.title}>Lịch trên thiết bị</Text>
    </View>
    <Text style={s.note}>Lưu một chiều, nhắc trước 30 phút nếu lịch hỗ trợ.</Text>
    {!!message && <Text style={s.warning}>{message}</Text>}
    {blocked && <Button variant="ghost" title="Mở cài đặt" onPress={() => void Linking.openSettings()
      .catch(() => setMessage("Không mở được cài đặt. Hãy cấp quyền trong cài đặt thiết bị."))} />}
    <Button title={saved ? "✓ Đã lưu Lịch" : "Lưu vào Lịch"} variant="outline" loading={loading}
      disabled={saved} onPress={save} />
  </Card>;
}
const useStyles = makeStyles(colors => StyleSheet.create({
  card: { gap: spacing.smPlus },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  title: { fontSize: typography.fontSize.md, fontWeight: "700", color: colors.text, flexShrink: 1 },
  note: { fontSize: typography.fontSize.sm, lineHeight: 20, color: colors.textSecondary },
  warning: { color: colors.warningDark },
}));
