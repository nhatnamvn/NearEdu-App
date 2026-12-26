import { makeStyles, useColors } from "@/shared/theme/ThemeProvider";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Card } from "@/shared/components";
import { radius, spacing, typography } from "@/shared/theme";
import type { ReputationSummary } from "@/types/domain";
import { restricted, scoreLabel } from "./account";

export function ProfileReputation({ score }: { score: ReputationSummary }) {
  const s = useStyles();
  const colors = useColors();
  const limited = restricted(score);
  const learner = score.mode === "learner";
  const color = limited ? colors.warningDark : colors.successDark;
  return <View style={[s.score, limited && s.limited]}>
    <Text style={[s.scoreTitle, { color }]}><Ionicons name="shield-checkmark-outline" size={16} />{" "}
      {learner ? "Uy tín" : "Uy tín gia sư"}: {scoreLabel(score.score)}</Text>
    <Text style={[s.note, { color }]}>{limited ?
      (learner ? "Tạm dừng đặt lịch học đến đầu tháng sau. Bạn vẫn có thể kháng cáo buổi học đủ điều kiện." :
        "Tạm dừng nhận lớp đến đầu tháng sau.") :
      learner ? "Trừ điểm khi hủy sát giờ hoặc vắng mặt." : "Đầu tháng về 5/5. Khi còn 0 điểm, bạn tạm dừng nhận lớp."}</Text>
  </View>;
}

export function ProfileMenu({ tutor }: { tutor?: boolean }) {
  const s = useStyles();
  const colors = useColors();
  return <Card style={s.menu}>
    {tutor && <>
      <Pressable accessibilityRole="button" onPress={() => router.push("/tutor-setup?section=profile")}
        style={({ pressed }) => [s.menuRow, s.line, pressed && s.pressed]}>
        <Ionicons name="school-outline" size={20} color={colors.navy} />
        <Text style={s.item}>Hồ sơ giảng dạy</Text>
        <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
      </Pressable>
      <Pressable accessibilityRole="button" onPress={() => router.push("/tutor-setup?section=availability")}
        style={({ pressed }) => [s.menuRow, s.line, pressed && s.pressed]}>
        <Ionicons name="calendar-outline" size={20} color={colors.navy} />
        <Text style={s.item}>Lịch rảnh hàng tuần</Text>
        <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
      </Pressable>
      <Pressable accessibilityRole="button" onPress={() => router.push("/tutor-setup?section=verification")}
        style={({ pressed }) => [s.menuRow, s.line, pressed && s.pressed]}>
        <Ionicons name="id-card-outline" size={20} color={colors.navy} />
        <Text style={s.item}>Minh chứng sinh viên / Bằng cấp</Text>
        <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
      </Pressable>
    </>}
    <Pressable accessibilityRole="button" onPress={() => router.push("/account-security")}
      style={({ pressed }) => [s.menuRow, s.line, pressed && s.pressed]}>
      <Ionicons name="shield-checkmark-outline" size={20} color={colors.textSecondary} />
      <Text style={s.item}>Tài khoản &amp; Bảo mật</Text>
      <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
    </Pressable>
    <Pressable accessibilityRole="button" onPress={() => router.push("/settings")}
      style={({ pressed }) => [s.menuRow, pressed && s.pressed]}>
      <Ionicons name="settings-outline" size={20} color={colors.icon} />
      <Text style={s.item}>Cài đặt</Text>
      <Ionicons name="chevron-forward" size={18} color={colors.icon} />
    </Pressable>
  </Card>;
}

const useStyles = makeStyles(colors => StyleSheet.create({
  note: { fontSize: typography.fontSize.xs, lineHeight: 17, color: colors.textSecondary },
  score: { paddingVertical: spacing.sm, paddingHorizontal: spacing.smPlus, borderRadius: radius.md,
    backgroundColor: colors.successLight, gap: 2 },
  scoreTitle: { fontSize: typography.fontSize.sm, fontWeight: "700" },
  limited: { backgroundColor: colors.warningLight },
  menu: { padding: 0, gap: 0, borderRadius: radius.lg, overflow: "hidden" },
  menuRow: { paddingHorizontal: spacing.smPlus, flexDirection: "row", alignItems: "center", gap: spacing.sm, minHeight: 52 },
  line: { borderBottomWidth: 1, borderColor: colors.border },
  pressed: { backgroundColor: colors.background },
  item: { fontSize: typography.fontSize.sm, color: colors.text, fontWeight: "500", flex: 1 },
}));
