import { makeStyles, useColors } from "@/shared/theme/ThemeProvider";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useEffect, useRef, useState } from "react";
import { Keyboard, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import type { WebView } from "react-native-webview";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { Button, ErrorState, Header, Input, Loading, ScreenContainer } from "@/shared/components";
import { radius, spacing, typography } from "@/shared/theme";
import { LeafletView } from "@/features/discovery/components/LeafletView";
import { useDiscoveryLocation } from "@/features/discovery/hooks/useDiscoveryLocation";
import { parseEvent, validPoint, type MapCommand } from "@/features/discovery/utils/mapBridge";
import type { Coordinates } from "@/types/domain";
import type { BookingForm } from "../hooks/useBookingForm";

type Props = { model: BookingForm; camera?: Coordinates };
type Position = ReturnType<typeof useDiscoveryLocation>;
const describe = (p: Coordinates) => p.latitude.toFixed(5) + ", " + p.longitude.toFixed(5);

export function BookingLocationField({ model, camera }: Props) {
  const s = useStyles();
  const colors = useColors();
  const { draft, update } = model;
  const location = useDiscoveryLocation(false);
  const [open, show] = useState(false);
  const area = location.center?.point === draft.point ? location.center?.label : undefined;
  function close() {
    location.cancelGps();
    show(false);
  }
  return <>
    <Pressable accessibilityRole="button" style={s.field} onPress={() => {
      Keyboard.dismiss();
      show(true);
    }}>
      <Ionicons name="location-outline" size={23} color={colors.primary} />
      <View style={s.flex}>
        <Text style={s.label}>{draft.point ? area || "Điểm hẹn đã chọn" : "Chọn trên bản đồ"}</Text>
        <Text style={s.note}>{draft.point ? describe(draft.point) : "Dùng GPS hoặc ghim vị trí thủ công"}</Text>
      </View>
      {draft.point && <Text style={s.link}>Thay đổi</Text>}
      <Ionicons name="chevron-forward" color={colors.primary} size={17} />
    </Pressable>
    <Input label="Mô tả địa điểm" placeholder="Ví dụ: Cổng chính thư viện" value={draft.label}
      onChangeText={label => update({ label })} />
    <Input label="Hướng dẫn thêm (không bắt buộc)" placeholder="Cách tìm điểm hẹn…" value={draft.directions}
      onChangeText={directions => update({ directions })} />
    {open && <Modal visible animationType="slide" onRequestClose={close}>
      <SafeAreaProvider>
        <LocationPicker location={location} camera={draft.point ?? camera}
          initial={draft.point} close={close} confirm={point => {
            if (location.center?.point !== point) location.choose(point);
            update({ point });
            close();
          }} />
      </SafeAreaProvider>
    </Modal>}
  </>;
}

export function LocationPicker({ location, initial, camera, close, confirm, teaching, locate }: {
  teaching?: boolean; locate?: boolean;
  location: Position; initial?: Coordinates; camera?: Coordinates; close: () => void; confirm: (point: Coordinates) => void;
}) {
  const s = useStyles();
  const colors = useColors();
  const [pin, setPin] = useState(initial);
  const [view, setView] = useState(camera);
  const previous = useRef(location.center?.point);
  const web = useRef<WebView<unknown>>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const startGps = location.locate;
  useEffect(() => { if (locate) void startGps(true); }, [locate, startGps]);
  const gps = location.center?.point;
  const status = location.permission;
  const checking = status === "checking";

  useEffect(() => {
    if (!gps || previous.current === gps) return;
    previous.current = gps;
    setView(gps);
    setPin(gps);
  }, [gps]);
  useEffect(() => {
    if (ready || failed) return;
    const timer = setTimeout(() => setFailed(true), 18000);
    return () => clearTimeout(timer);
  }, [ready, failed, attempt]);
  function send(msg: MapCommand) {
    web.current?.postMessage(JSON.stringify(msg));
  }
  useEffect(() => {
    if (ready) send({ type: "SET_CAMERA", point: view });
  }, [ready, view]);
  useEffect(() => {
    if (ready) send({ type: "SET_PIN", active: true, point: pin });
  }, [ready, pin]);

  function receive(raw: string) {
    const event = parseEvent(raw);
    if (event?.type === "MAP_READY") setReady(true);
    else if (event?.type === "MAP_ERROR") setFailed(true);
    else if (event?.type === "LOCATION_SELECTED") {
      location.cancelGps();
      setPin(event.point);
    }
  }
  const issue = status === "blocked" || status === "denied" ? "Chưa có quyền vị trí. Bạn vẫn có thể ghim thủ công."
    : status === "failed" || status === "disabled" ? "Không lấy được GPS. Hãy thử lại hoặc ghim thủ công." : "";
  return <ScreenContainer padding={0} backgroundColor={colors.surface}>
    <Header title={teaching ? "Khu vực giảng dạy" : "Chọn điểm hẹn"} onBack={close} style={s.header} />
    <View style={s.flex}>
      {failed ? <ErrorState variant="fullscreen" title="Không tải được bản đồ"
        description="Hãy kiểm tra kết nối và thử lại." onRetry={() => {
          setReady(false); setFailed(false); setAttempt(n => n + 1);
        }} /> : <>
        <LeafletView key={attempt} web={web} receive={receive} onFailure={() => setFailed(true)} />
        {!ready && <View style={s.loading}><Loading label="Đang tải bản đồ…" /></View>}
      </>}
    </View>
    <View style={s.controls}>
      <Text style={s.label}>{pin ? (teaching ? "Khu vực · " : "Điểm hẹn · ") + describe(pin) : (teaching ? "Chạm để ghim khu vực giảng dạy" : "Chạm lên bản đồ để ghim điểm hẹn")}</Text>
      <Text style={s.note}>{issue || "Chạm vào điểm khác để điều chỉnh vị trí trước khi xác nhận."}</Text>
      <Button variant="outline" loading={checking} title={checking ? "Đang định vị…" : status === "blocked" ? "Mở cài đặt vị trí" : "Dùng vị trí hiện tại"}
        leadingIcon={<Ionicons name="locate" color={colors.primary} size={18} />}
        onPress={status === "blocked" ? location.openSettings : () => location.locate(true)} />
      <Button title={teaching ? "Xác nhận khu vực" : "Xác nhận điểm hẹn"} disabled={!validPoint(pin) || checking}
        onPress={() => { if (validPoint(pin)) confirm(pin); }} />
    </View>
  </ScreenContainer>;
}

const useStyles = makeStyles(colors => StyleSheet.create({
  header: { paddingHorizontal: spacing.sm, minHeight: 56 },
  flex: { flex: 1 },
  controls: { padding: spacing.md, gap: spacing.sm },
  field: { flexDirection: "row", alignItems: "center", gap: spacing.sm, padding: spacing.smPlus,
    borderRadius: radius.lg, borderWidth: 1, borderColor: colors.primary, backgroundColor: colors.skyWash },
  label: { fontSize: typography.fontSize.sm, color: colors.text, fontWeight: "600" },
  link: { fontSize: typography.fontSize.sm, color: colors.primary, fontWeight: "600" },
  note: { color: colors.textSecondary, fontSize: typography.fontSize.xs, lineHeight: 18 },
  loading: { ...StyleSheet.absoluteFill, backgroundColor: colors.background, justifyContent: "center" },
}));
