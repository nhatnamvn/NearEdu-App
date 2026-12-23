import { makeStyles, useColors } from "@/shared/theme/ThemeProvider";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useEffect, useMemo, useRef, useState } from "react";
import { PanResponder, ScrollView, StyleSheet, View } from "react-native";
import type { WebView } from "react-native-webview";
import { Button, ErrorState, IconButton, Loading } from "@/shared/components";
import { radius, shadows, spacing } from "@/shared/theme";
import type { Discovery } from "../hooks/useDiscovery";
import { markers, parseEvent, type MapCommand } from "../utils/mapBridge";
import { LeafletView } from "./LeafletView";
import { TutorCard, type TutorActions } from "./TutorCard";

export function DiscoveryMap({ model, actions }: { model: Discovery; actions: TutorActions }) {
  const s = useStyles();
  const colors = useColors();
  const { location, tutors, selection, select, selected, radius } = model;
  const { pinning, pin, center } = location;
  const visible = model.viewMode === "map";
  const swipe = PanResponder.create({
    onMoveShouldSetPanResponderCapture: (_, g) => selection.length > 1 && Math.abs(g.dx) > 12 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
    onPanResponderRelease: (_, g) => { if (Math.abs(g.dx) > 35) model.step(g.dx < 0 ? 1 : -1); },
  });
  const web = useRef<WebView<unknown>>(null);
  const [ready, setReady] = useState(0);
  const [failed, setFailed] = useState(false);
  const [attempt, retry] = useState(0);
  const [height, setHeight] = useState(0);
  const inset = selected && !pinning ? height : 0;
  const pins = useMemo(() => markers(tutors), [tutors]);
  const point = center?.point;
  const source = center?.demo ? "demo" : center?.source;
  const selectedId = selected?.tutorId;
  function send(message: MapCommand) {
    web.current?.postMessage(JSON.stringify(message));
  }
  useEffect(() => {
    if (ready || failed) return;
    const timer = setTimeout(() => setFailed(true), 18000);
    return () => clearTimeout(timer);
  }, [ready, failed, attempt]);
  useEffect(() => {
    if (visible && ready) send({ type: "SET_SEARCH", point, source, tutors: pins, radius });
  }, [point, source, pins, radius, ready, visible]);
  useEffect(() => {
    if (visible && ready) send({ type: "SET_SELECTION", id: selectedId, inset });
  }, [selectedId, inset, ready, visible]);
  useEffect(() => {
    if (visible && ready) send({ type: "SET_PIN", active: pinning, point: pin });
  }, [pinning, pin, ready, visible]);

  function receive(raw: string) {
    const event = parseEvent(raw);
    switch (event?.type) {
      case "MAP_READY": setReady(value => value + 1); break;
      case "MAP_ERROR": setFailed(true); break;
      case "MARKER_SELECTED":
        if (!pinning) select(event.ids.filter(id => tutors.some(t => t.tutorId === id)));
        break;
      case "LOCATION_SELECTED": if (pinning) location.setPin(event.point); break;
      case "CLEAR_SELECTION": select([]); break;
    }
  }
  if (failed) return <ScrollView contentContainerStyle={s.error}>
    <ErrorState title="Không tải được bản đồ" description="Kiểm tra mạng hoặc xem gia sư trong danh sách."
      onRetry={() => { setReady(0); setFailed(false); retry(n => n + 1); }} />
    <Button variant="outline" title={center ? "Xem danh sách" : "Chọn vị trí"}
      onPress={() => {
        if (pinning) location.cancelPin();
        if (center) model.setViewMode("list");
        else location.show(true);
      }} />
  </ScrollView>;
  return <View style={s.fill}>
    <LeafletView discovery key={attempt} web={web} receive={receive} onFailure={() => setFailed(true)} />
    {!ready && <View style={s.loading}><Loading label="Đang tải bản đồ…" /></View>}
    {ready > 0 && center && <IconButton accessibilityLabel="Về tâm tìm kiếm" style={[s.locate, { bottom: inset + spacing.lg }]}
      icon={<Ionicons name="locate" color={colors.primary} size={22} />}
      onPress={() => { select([]); send({ type: "RECENTER" }); }} />}
    {selected && !pinning && <ScrollView key={selected.tutorId} style={s.sheet} onLayout={e => setHeight(Math.ceil(e.nativeEvent.layout.height))}>
      <View {...swipe.panHandlers}>
        <TutorCard tutor={selected} {...actions} subjectIds={model.appliedFilter.subjectIds} onClose={() => select([])}
          group={selection.length > 1 ? { size: selection.length, index: model.index, step: model.step } : undefined} />
      </View>
    </ScrollView>}
  </View>;
}

const useStyles = makeStyles(colors => StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.skyWash },
  error: { flexGrow: 1, justifyContent: "center", padding: spacing.md, gap: spacing.sm },
  loading: { ...StyleSheet.absoluteFill, justifyContent: "center", backgroundColor: colors.background },
  locate: { position: "absolute", right: spacing.md, backgroundColor: colors.surface,
    minWidth: 42, minHeight: 42, borderWidth: 1, borderColor: colors.border, ...shadows.card },
  sheet: { position: "absolute", bottom: 0, left: 0, right: 0, maxHeight: "60%",
    backgroundColor: colors.surface, borderTopLeftRadius: radius.xxl, borderTopRightRadius: radius.xxl },
}));
