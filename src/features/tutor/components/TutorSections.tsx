import { makeStyles, useColors } from "@/shared/theme/ThemeProvider";
import Ionicons from "@expo/vector-icons/Ionicons";
import { openMaps as openMapPoint } from "@/services/openMaps";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Card, ErrorState, Skeleton, useToast } from "@/shared/components";
import { radius, spacing, typography } from "@/shared/theme";
import type { PublicLocation } from "@/types/domain";
import { validPoint } from "@/features/discovery/utils/mapBridge";
import { useTutorWeek } from "../hooks/useTutorDetail";
import { shortDate, timeRange } from "../utils/tutorDetail";
import { useSection } from "./TutorProfile";

export function TutorAvailabilitySection({ tutorId }: { tutorId: string }) {
  const section = useSection();
  const s = useStyles();
  const { data, error, retry } = useTutorWeek(tutorId);
  const days = data?.filter(day => day.slots.length);
  return <Card style={section.card}>
    <Text style={section.title}>Lịch rảnh trong tuần</Text>
    {error ? <ErrorState variant="compact" title="Không tải được lịch rảnh" description={error.message} onRetry={retry} />
      : !data ? <Skeleton height={104} /> : !days?.length ?
        <Text style={section.body}>Gia sư chưa có lịch rảnh phù hợp.</Text> : <>
          <Text style={s.note}>Giờ còn trống từ {shortDate(data[0].date)} đến {shortDate(data[6].date)} · UTC+7</Text>
          {days.map(day => <View key={day.date} style={s.day}>
            <View style={s.date}>
              <Text style={s.weekday}>{day.label}</Text>
              <Text style={s.note}>{shortDate(day.date)}</Text>
            </View>
            <View style={s.slots}>
              {day.slots.map(slot => <Text key={slot.startAt} style={s.slot}>{timeRange(slot)}</Text>)}
            </View>
          </View>)}
        </>}
  </Card>;
}

export function TutorLocationSection({ location }: { location?: PublicLocation }) {
  const section = useSection();
  const s = useStyles();
  const colors = useColors();
  const { showToast } = useToast();
  const point = location?.approximatePoint;
  async function openMaps() {
    if (!validPoint(point)) return;
    try {
      await openMapPoint(point);
    } catch {
      showToast({ type: "error", title: "Không mở được bản đồ. Vui lòng thử lại." });
    }
  }
  return <Card style={section.card}>
    <Text style={section.title}>Khu vực của gia sư</Text>
    {!location?.label?.trim() ? <Text style={section.body}>Chưa có thông tin khu vực công khai.</Text> :
      <View style={s.area}>
        <Ionicons name="location" size={22} color={colors.primary} />
        <View style={s.place}>
          <Text style={s.weekday}>{location.label}</Text>
          <Text style={s.note}>Khu vực tương đối · Không lộ số nhà riêng</Text>
        </View>
        {validPoint(point) && <Pressable accessibilityRole="link" style={s.maps} onPress={openMaps}>
          <Ionicons name="map-outline" size={16} color={colors.primary} />
          <Text style={s.open}>Mở Maps</Text>
        </Pressable>}
      </View>}
  </Card>;
}

const useStyles = makeStyles(colors => StyleSheet.create({
  note: { color: colors.textSecondary, fontSize: typography.fontSize.xs },
  day: { flexDirection: "row", alignItems: "center", gap: spacing.sm, flexWrap: "wrap",
    borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.border, paddingTop: spacing.sm },
  date: { minWidth: 68, gap: 2 },
  weekday: { fontSize: typography.fontSize.sm, fontWeight: "600", color: colors.text },
  slots: { flexGrow: 1, flexBasis: 148, flexDirection: "row", flexWrap: "wrap", justifyContent: "flex-end", gap: 6 },
  slot: { backgroundColor: colors.skyWash, color: colors.primaryDark, borderRadius: radius.full,
    fontVariant: ["tabular-nums"], fontSize: typography.fontSize.xs, fontWeight: "600",
    paddingVertical: 6, paddingHorizontal: spacing.smPlus, overflow: "hidden" },
  area: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: spacing.sm,
    backgroundColor: colors.background, borderRadius: radius.lg, padding: spacing.smPlus },
  place: { flexGrow: 1, flexBasis: 130, gap: spacing.xs },
  maps: { flexDirection: "row", alignItems: "center", minHeight: 44, gap: spacing.xs, marginLeft: "auto" },
  open: { fontSize: typography.fontSize.sm, fontWeight: "600", color: colors.primary },
}));
