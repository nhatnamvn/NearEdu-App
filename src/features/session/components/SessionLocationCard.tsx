import { makeStyles, useColors } from "@/shared/theme/ThemeProvider";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useEffect, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import type { WebView } from "react-native-webview";
import { LeafletView } from "@/features/discovery/components/LeafletView";
import { parseEvent, validPoint, type MapCommand } from "@/features/discovery/utils/mapBridge";
import { attendanceRadiusM } from "@/services/geography";
import { openMaps } from "@/services/openMaps";
import { Button, Card, ErrorState, Loading, useToast } from "@/shared/components";
import { radius, spacing, typography } from "@/shared/theme";
import type { Coordinates, MeetingLocation } from "@/types/domain";

function Preview({ point, device }: { point: Coordinates; device?: Coordinates }) {
  const s = useStyles();
  const web = useRef<WebView<unknown>>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    if (ready || failed) return;
    const timer = setTimeout(() => setFailed(true), 18000);
    return () => clearTimeout(timer);
  }, [attempt, ready, failed]);
  useEffect(() => {
    if (!ready) return;
    const message: MapCommand = { type: "SHOW_MEETING", point, device, radius: attendanceRadiusM };
    web.current?.postMessage(JSON.stringify(message));
  }, [point, device, ready]);
  if (failed) return <ErrorState variant="compact" title="Không tải được bản đồ"
    description="Bạn vẫn có thể mở Maps và điểm danh bằng GPS." onRetry={() => {
      setReady(false); setFailed(false); retry(n => n + 1);
    }} />;
  return <View style={s.map}>
    <LeafletView key={attempt} web={web} onFailure={() => setFailed(true)} receive={raw => {
      const event = parseEvent(raw);
      if (event?.type === "MAP_READY") setReady(true);
      if (event?.type === "MAP_ERROR") setFailed(true);
    }} />
    {!ready && <Loading style={s.loading} label="Đang tải bản đồ…" />}
  </View>;
}

export function SessionLocationCard({ place, device, teaching }: { place: MeetingLocation; device?: Coordinates; teaching?: boolean }) {
  const s = useStyles();
  const colors = useColors();
  const { showToast } = useToast();
  return <Card style={s.card}>
    <View style={s.row}>
      <Ionicons name="location-outline" size={21} color={colors.primary} />
      <Text style={s.title}>{teaching ? "Địa điểm dạy" : "Địa điểm học"}</Text>
    </View>
    <Text style={s.label}>{place.label}</Text>
    {!!place.directionsNote && <Text style={s.note}>{place.directionsNote}</Text>}
    {validPoint(place.point) ? <>
      <Preview point={place.point} device={device} />
      {!!device && <Text style={s.note}>Chấm xanh đậm là điểm hẹn. Chấm xanh sáng là thiết bị.</Text>}
      <Button title="Mở Maps" variant="outline" leadingIcon={<Ionicons name="map-outline" color={colors.primary} size={18} />}
        onPress={() => void openMaps(place.point).catch(() => showToast({ type: "error", title: "Không mở được bản đồ." }))} />
    </> : <Text style={s.note}>Thiếu tọa độ điểm hẹn. Vui lòng tải lại buổi học.</Text>}
  </Card>;
}
const useStyles = makeStyles(colors => StyleSheet.create({
  card: { gap: spacing.sm },
  row: { flexDirection: "row", gap: spacing.sm, alignItems: "center" },
  title: { color: colors.text, fontWeight: "700", fontSize: typography.fontSize.md },
  label: { color: colors.text, fontWeight: "600", fontSize: typography.fontSize.sm },
  note: { color: colors.textSecondary, lineHeight: 19, fontSize: typography.fontSize.sm },
  map: { height: 180, borderRadius: radius.lg, overflow: "hidden" },
  loading: { ...StyleSheet.absoluteFill, backgroundColor: colors.skyWash },
}));
