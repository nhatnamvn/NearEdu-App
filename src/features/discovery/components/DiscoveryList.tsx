import { makeStyles, useColors } from "@/shared/theme/ThemeProvider";
import Ionicons from "@expo/vector-icons/Ionicons";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { Button, Card, EmptyState, ErrorState, Loading, Skeleton } from "@/shared/components";
import { radius, spacing, typography } from "@/shared/theme";
import { sorts, type Discovery } from "../hooks/useDiscovery";
import { TutorCard, type TutorActions } from "./TutorCard";

export function ResultsState({ model: m }: { model: Discovery }) {
  const s = useStyles();
  const colors = useColors();
  if (m.loading) return <View style={s.skeleton}>
    {[1,2,3].map(key => <Card key={key}>
      <Skeleton width="60%" height={20} /><Skeleton height={38} /><Skeleton height={42} />
    </Card>)}
  </View>;
  if (m.error) return <ErrorState title="Không tải được gia sư" description={m.error} onRetry={m.refresh} />;
  return <EmptyState icon={<Ionicons name="location-outline" color={colors.primary} size={32} />}
    title={m.location.center ? "Chưa tìm thấy gia sư phù hợp" : "Chọn vị trí tìm kiếm"}
    description={m.location.center ? "Thử thay đổi vị trí hoặc tăng bán kính tìm kiếm." : "Dùng GPS hoặc ghim điểm để xem gia sư quanh bạn."}
    action={<Button title="Chọn vị trí" onPress={() => m.location.show(true)} />} />;
}

export function DiscoveryList({ model: m, actions, openSort }: {
  model: Discovery; actions: TutorActions; openSort: () => void;
}) {
  const s = useStyles();
  const colors = useColors();
  const point = m.location.center?.point;
  const count = point ? (m.nextCursor ? "Đã tải " : "Tìm thấy ") + m.tutors.length + " gia sư" : "Gia sư quanh bạn";
  return <View style={s.fill}>
    <View style={s.top}>
      <Text style={s.count}>{m.loading ? "Đang tìm…" : m.error && !m.tutors.length ? "Gia sư" : count}</Text>
      <Pressable hitSlop={5} style={s.sort} accessibilityRole="button" onPress={openSort}>
        <Text style={s.sortText}>Sắp xếp: {sorts[m.sort]}</Text>
        <Ionicons name="chevron-down" size={14} color={colors.text} />
      </Pressable>
    </View>
    <FlatList key={JSON.stringify(m.filter)} data={m.tutors}
      contentContainerStyle={s.body} keyExtractor={t => t.tutorId}
      renderItem={({ item }) => <TutorCard tutor={item} subjectIds={m.appliedFilter.subjectIds} {...actions} />}
      refreshing={m.refreshing} onRefresh={m.refresh} onEndReachedThreshold={0.4}
      onEndReached={() => { if (m.viewMode === "list" && m.nextCursor && !m.error) void m.loadMore(); }}
      ListEmptyComponent={<ResultsState model={m} />}
      ListFooterComponent={m.loadingMore ? <Loading /> : m.error && m.tutors.length
        ? <ErrorState variant="compact" description={m.error} onRetry={m.retry} /> : undefined}
    />
  </View>;
}

const useStyles = makeStyles(colors => StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.background },
  top: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", justifyContent: "space-between",
    paddingHorizontal: spacing.md, paddingVertical: spacing.smPlus, gap: spacing.xs },
  count: { fontSize: typography.fontSize.xs, color: colors.textSecondary },
  sort: { backgroundColor: colors.surface, flexDirection: "row", gap: spacing.xs, alignItems: "center", borderWidth: 1,
    borderColor: colors.border, borderRadius: radius.full, paddingHorizontal: spacing.sm, minHeight: 32 },
  sortText: { fontSize: typography.fontSize.xs, color: colors.text, fontWeight: "500", flexShrink: 1 },
  body: { flexGrow: 1, paddingHorizontal: spacing.md, paddingBottom: spacing.lg, gap: spacing.md },
  skeleton: { gap: spacing.md },
}));
