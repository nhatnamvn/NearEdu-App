import { makeStyles, useColors } from "@/shared/theme/ThemeProvider";
import { NotificationBell } from "@/features/notifications/NotificationBell";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { radius, shadows, spacing, typography } from "@/shared/theme";
import { countGroups, periods, priceOption, toggle, type FilterValues } from "../utils/filters";
import { formatRadius } from "../utils/format";
import { locationTitle } from "../utils/searchLocation";
import type { Discovery } from "../hooks/useDiscovery";

type Props = {
  model: Discovery;
  openFilters: () => void;
  openAI: () => void;
  openRadius: () => void;
};

export function DiscoveryHeader({ model: m, openRadius, openFilters, openAI }: Props) {
  const s = useStyles();
  const colors = useColors();
  const { center, pinning } = m.location;
  const filter = m.appliedFilter;
  const count = countGroups(filter);
  const hasChips = Boolean(
    filter.subjectIds.length || filter.priceRange || filter.periods?.length || filter.verifiedOnly,
  );
  const isMap = m.viewMode === "map";
  const area = locationTitle(center);
  return <View style={[s.header, isMap && s.map]}>
    <View style={s.row}>
      <Pressable accessibilityRole="button" style={[s.pill,s.location]} onPress={() => m.location.show(true)}>
        <Ionicons name={center?.source === "gps" ? "locate" : "location"} size={17} color={colors.primary} />
        <Text style={s.area} numberOfLines={1}>{__DEV__ && center?.demo ? "Demo · " : ""}{area}</Text>
        <Ionicons name="chevron-down" size={14} color={colors.textSecondary} />
      </Pressable>
      <NotificationBell />
    </View>
    <Pressable style={s.ai} accessibilityRole="button" onPress={openAI}>
      <Ionicons name="sparkles" color={colors.primary} size={20} />
      <Text style={s.hint} numberOfLines={1}>Tìm với AI (VD: Giải tích 1 tối T3–T5)</Text>
    </Pressable>
    <View style={s.row}>
      <Pressable style={s.pill} accessibilityRole="button" onPress={openFilters}>
        <Ionicons name="options-outline" color={colors.primary} size={16} /><Text style={s.text}>Bộ lọc{count ? " (" + count + ")" : ""}</Text>
      </Pressable>
      <Pressable style={[s.pill,s.radius]} accessibilityRole="button" onPress={openRadius}>
        <Text style={s.accent}>{formatRadius(m.radius)}</Text>
      </Pressable>
      <Pressable style={[s.pill,s.toggle]} accessibilityRole="button" onPress={() => {
        if (pinning) m.location.cancelPin();
        m.setViewMode(isMap ? "list" : "map");
      }}>
        <Ionicons name={isMap ? "list" : "map-outline"} size={16} color={colors.text} />
        <Text style={s.text}>{isMap ? "Danh sách" : "Bản đồ"}</Text>
      </Pressable>
    </View>
    {hasChips && <AppliedChips model={m} />}
  </View>;
}

function AppliedChips({ model: m }: { model: Discovery }) {
  const s = useStyles();
  const colors = useColors();
  const f = m.appliedFilter;
  function chip(key: string, label: string, patch: Partial<FilterValues>) {
    return <Pressable key={key} accessibilityRole="button" accessibilityLabel={"Xóa " + label}
      style={[s.pill, s.summary]} onPress={() => m.apply(old => ({ ...old, ...patch }))}>
      <Text style={s.accent}>{label}</Text><Ionicons name="close" color={colors.primary} size={15} />
    </Pressable>;
  }
  return <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips}>
    {f.subjectIds.map(id => chip(id, m.subjects.items?.find(t => t.id === id)?.name ?? "Môn học",
      { subjectIds: toggle(f.subjectIds, id) }))}
    {f.priceRange && chip("price", priceOption(f)?.label ?? "Học phí", { priceRange: undefined })}
    {f.periods?.map(p => chip(p, periods[p], { periods: toggle(f.periods ?? [], p) }))}
    {f.verifiedOnly && chip("verified", "Đã xác thực", { verifiedOnly: false })}
  </ScrollView>;
}

const useStyles = makeStyles(colors => StyleSheet.create({
  header: { gap: spacing.sm, paddingHorizontal: spacing.md, paddingTop: spacing.xs, paddingBottom: spacing.smPlus,
    backgroundColor: colors.surface, borderBottomWidth: 1, borderColor: colors.border },
  map: { backgroundColor: colors.background },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.sm, flexWrap: "wrap" },
  location: { marginRight: "auto", flexShrink: 1, maxWidth: "82%" },
  area: { fontSize: typography.fontSize.xs, fontWeight: "500", color: colors.text, flexShrink: 1 },
  ai: { backgroundColor: colors.surface, flexDirection: "row", alignItems: "center", paddingHorizontal: spacing.md,
    borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, gap: spacing.sm, minHeight: 46, ...shadows.card },
  hint: { color: colors.textSecondary, flexShrink: 1, fontSize: typography.fontSize.sm },
  pill: { flexDirection: "row", alignItems: "center", backgroundColor: colors.surface, paddingHorizontal: spacing.smPlus,
    borderColor: colors.border, borderWidth: 1, borderRadius: radius.full, minHeight: 34, gap: spacing.xs },
  radius: { backgroundColor: colors.skyWash, borderColor: colors.primary },
  chips: { gap: spacing.sm },
  summary: { backgroundColor: colors.skyWash, paddingHorizontal: spacing.sm, minHeight: 30 },
  toggle: { marginLeft: "auto" },
  text: { fontSize: typography.fontSize.xs, color: colors.text, fontWeight: "600" },
  accent: { fontSize: typography.fontSize.xs, color: colors.primary, fontWeight: "700" },
}));
