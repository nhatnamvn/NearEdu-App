import { makeStyles, useColors } from "@/shared/theme/ThemeProvider";
import { messageTutor } from "@/features/chat/navigation";
import { useCallback, useEffect, useState } from "react";
import { BackHandler, StyleSheet, Text, View } from "react-native";
import { useFocusEffect, useIsFocused, useRouter } from "expo-router";
import { Button, Loading, ScreenContainer } from "@/shared/components";
import { spacing, typography } from "@/shared/theme";
import { DiscoveryHeader } from "../components/DiscoveryHeader";
import { DiscoveryList } from "../components/DiscoveryList";
import { DiscoveryMap } from "../components/DiscoveryMap";
import { DiscoverySheets, type Menu } from "../components/DiscoverySheets";
import { FilterSheet } from "../components/FilterSheet";
import { NeedSheet } from "../components/NeedSheet";
import { useOpenTutor, useRecommendationRequest } from "../providers/RecommendationProvider";
import { useDiscovery } from "../hooks/useDiscovery";

export default function DiscoveryScreen() {
  const s = useStyles();
  const colors = useColors();
  const m = useDiscovery();
  const router = useRouter();
  const { setRequest, setLastCenter } = useRecommendationRequest();
  const focused = useIsFocused();
  const { location: loc } = m;
  useEffect(() => {
    if (loc.center?.point) setLastCenter(loc.center.point);
  }, [loc.center?.point, setLastCenter]);
  const [menu, setMenu] = useState<Menu>();
  const close = () => setMenu(undefined);
  const open = (sheet: "filter" | "need") => m.filter ? setMenu(sheet) : loc.show(true);
  const actions = {
    onProfile: useOpenTutor(m.filter?.center),
    onMessage: messageTutor,
  };
  const list = m.viewMode === "list";
  const [visitedList, setVisitedList] = useState(false);
  useFocusEffect(useCallback(() => {
    if (list && !visitedList) setVisitedList(true);
    const back = BackHandler.addEventListener("hardwareBackPress", () => {
      if (loc.pinning) loc.cancelPin();
      else if (list) m.setViewMode("map");
      else if (m.selected) m.select([]);
      else return false;
      return true;
    });
    return () => back.remove();
  }, [loc, list, m, visitedList]));

  return <ScreenContainer edges={["top","left","right"]} padding={0} backgroundColor={list ? colors.surface : colors.background}>
    <DiscoveryHeader model={m} openRadius={() => setMenu("radius")}
      openFilters={() => open("filter")} openAI={() => open("need")} />
    <View style={s.fill}>
      <View style={s.full} accessibilityElementsHidden={list} importantForAccessibility={list ? "no-hide-descendants" : "auto"}
        pointerEvents={list ? "none" : "auto"}>
        <>
          {loc.pinning && <View style={s.pin}>
            <Text style={s.prompt}>{loc.pin ? "Dùng điểm đã ghim?" : "Chạm bản đồ để chọn điểm"}</Text>
            <Button size="sm" title="Hủy" variant="ghost" onPress={loc.cancelPin} />
            {loc.pin && <Button size="sm" title="Xác nhận" loading={loc.permission==="checking"} onPress={() => loc.pin && loc.choose(loc.pin)} />}
          </View>}
          <DiscoveryMap model={m} actions={actions} />
          {!loc.pinning && <View pointerEvents="box-none" style={s.status}>
            {!loc.center ? loc.permission==="checking" ? <Loading style={s.float} label="Đang kiểm tra vị trí…" /> :
              <Button size="sm" title="Chọn vị trí tìm kiếm" onPress={() => loc.show(true)} /> :
            m.loading || m.loadingMore || m.refreshing ? <Loading style={s.float} label="Đang tìm gia sư…" /> :
              m.error ? <Button size="sm" title={m.error + " Thử lại"} onPress={m.retry} /> :
              !m.tutors.length ? <Button size="sm" style={s.float} variant="outline"
                title="Chưa tìm thấy gia sư phù hợp · Đổi vị trí" onPress={() => loc.show(true)} /> :
              m.nextCursor ? <Button size="sm" title="Tải thêm gia sư" onPress={m.loadMore} /> : null}
          </View>}
        </>
      </View>
      {(visitedList || list) && <View style={[s.full, !list && s.hidden]}>
        <DiscoveryList model={m} actions={actions} openSort={() => setMenu("sort")} />
      </View>}
    </View>
    {focused && <DiscoverySheets model={m} menu={menu} close={close} />}
    {focused && !loc.visible && m.filter && menu === "filter" &&
      <FilterSheet model={m} filter={m.filter} close={close} />}
    {focused && !loc.visible && m.filter && menu === "need" && <NeedSheet close={close} submit={need => {
      if (!m.filter) return;
      setRequest({ ...m.filter, need });
      close();
      router.push("/ai-matches");
    }} />}
  </ScreenContainer>;
}

const useStyles = makeStyles(colors => StyleSheet.create({
  fill: { flex: 1 },
  full: { ...StyleSheet.absoluteFill },
  hidden: { display: "none" },
  pin: { flexDirection: "row", alignItems: "center", paddingHorizontal: spacing.sm, backgroundColor: colors.surface },
  prompt: { flex: 1, fontSize: typography.fontSize.sm, color: colors.text },
  status: { position: "absolute", left: spacing.md, right: spacing.md, top: spacing.sm, alignItems: "center" },
  float: { backgroundColor: colors.surface, borderRadius: spacing.md, paddingVertical: spacing.sm },
}));
