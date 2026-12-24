import { makeStyles, useColors } from "@/shared/theme/ThemeProvider";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useEffect, useRef, useState } from "react";
import { Keyboard, Modal, StyleSheet, Text, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import type { WebView } from "react-native-webview";
import { LocationPicker } from "@/features/booking/components/BookingLocationField";
import { LeafletView } from "@/features/discovery/components/LeafletView";
import { useDiscoveryLocation } from "@/features/discovery/hooks/useDiscoveryLocation";
import { parseEvent } from "@/features/discovery/utils/mapBridge";
import { Button, Card, ErrorState, Input, Loading } from "@/shared/components";
import { radius, spacing } from "@/shared/theme";
import { teachingArea } from "@/services/tutorRules";
import type { Coordinates, PublicLocation } from "@/types/domain";
import { useSetupStyles } from "./setupStyles";

function Preview({ point }: { point: Coordinates }) {
  const u = useExtraStyles();
  const web = useRef<WebView<unknown>>(null);
  const [attempt, retry] = useState(0);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  useEffect(() => {
    if (state !== "loading") return;
    const timer = setTimeout(() => setState("error"), 18000);
    return () => clearTimeout(timer);
  }, [state,attempt]);
  useEffect(() => {
    if (state !== "ready") return;
    web.current?.postMessage(JSON.stringify({ type: "SET_CAMERA", point }));
    web.current?.postMessage(JSON.stringify({ type: "SET_PIN", active: true, point }));
  }, [point,state]);
  if (state === "error") return <ErrorState variant="compact" title="Không tải được bản đồ"
    onRetry={() => { retry(v => v + 1); setState("loading"); }} />;
  return <View style={u.map} pointerEvents="none">
    <LeafletView key={attempt} web={web} receive={raw => {
      const e = parseEvent(raw);
      if (e?.type === "MAP_READY") setState("ready");
      if (e?.type === "MAP_ERROR") setState("error");
    }} onFailure={() => setState("error")} />
    {state === "loading" && <Loading style={StyleSheet.absoluteFill} />}
  </View>;
}

export function TutorTeachingLocation({ area, change, error }: {
  area?: PublicLocation; change: (value: PublicLocation) => void; error?: string;
}) {
  const s = useSetupStyles();
  const u = useExtraStyles();
  const colors = useColors();
  const location = useDiscoveryLocation(false);
  const [mode, open] = useState<"gps" | "manual">();
  const [pending, setPending] = useState<Coordinates>();
  const label = location.center?.label;
  const point = location.center?.point;
  useEffect(() => {
    if (pending && point === pending && label && area) {
      setPending(undefined);
      change({ ...area, label });
    }
  }, [area, change, label, point, pending]);
  function close() { location.cancelGps(); open(undefined); }
  return <Card style={s.card}>
    <Text style={s.title}>Khu vực của bạn</Text>
    <Text style={s.note}>Ghim đại diện và tên khu vực có thể hiển thị công khai. Không nhập số nhà hoặc địa chỉ riêng tư. Tên ngoài danh mục chỉ hiện trên hồ sơ của bạn.</Text>
    <Input accessibilityLabel="Khu vực chung" placeholder="Chưa xác nhận vị trí" value={area?.label ?? ""}
      readOnly={!area} error={error} fieldStyle={s.field} style={s.input}
      startAdornment={<Ionicons name="location-outline" color={colors.primary} size={18} style={u.pin} />}
      onChangeText={text => { setPending(undefined); if (area) change({ ...area, label: text }); }} />
    <View style={s.wrap}>
      {(["gps","manual"] as const).map(choice => <Button key={choice} size="sm" variant="outline" style={s.compact}
        title={choice === "gps" ? "Vị trí hiện tại" : "Ghim trên bản đồ"} onPress={() => { Keyboard.dismiss(); open(choice); }}
        leadingIcon={<Ionicons name={choice === "gps" ? "locate-outline" : "map-outline"} color={colors.primary} size={18} />} />)}
    </View>
    {area && <>
      <Preview point={area.approximatePoint} />
      <Text style={s.note}>Đã xác nhận khu vực. Bạn có thể thay đổi ghim trước khi lưu.</Text>
    </>}
    {!!mode && <Modal visible animationType="slide" onRequestClose={close}>
      <SafeAreaProvider>
        <LocationPicker teaching locate={mode === "gps"} location={location} close={close}
          camera={area?.approximatePoint} initial={area?.approximatePoint}
          confirm={p => {
            const selected = teachingArea(p, location.center?.point === p ? label : undefined);
            if (!selected) return;
            if (location.center?.point !== p) location.choose(p);
            setPending(p);
            change(selected);
            close();
          }} />
      </SafeAreaProvider>
    </Modal>}
  </Card>;
}

const useExtraStyles = makeStyles(colors => StyleSheet.create({
  pin: { marginLeft: spacing.smPlus },
  map: { height: 146, borderRadius: radius.md, overflow: "hidden", backgroundColor: colors.background },
}));
