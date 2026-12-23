import { makeStyles, useColors } from "@/shared/theme/ThemeProvider";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { ActiveMode } from "@/shared/navigation/types";
import { radius, spacing, typography } from "@/shared/theme";
import { useAuthStyles } from "./AuthLayout";

const roles = [
  { id: "learner", title: "Học viên", description: "Tìm gia sư", icon: "bag-outline" },
  { id: "tutor", title: "Gia sư", description: "Nhận dạy kèm", icon: "school-outline" },
] as const;

export function RoleSelector({ mode, select, disabled, onboarding }: { onboarding?: boolean; mode: ActiveMode; select: (mode: ActiveMode) => void; disabled: boolean }) {
  const styles = useAuthStyles();
  const s = useStyles();
  const colors = useColors();
  return <View style={s.group}>
    {!onboarding && <Text style={[styles.label,s.title]}>Bạn tham gia với vai trò nào?</Text>}
    <View accessibilityRole="radiogroup" style={onboarding ? s.group : s.row}>
      {roles.map(r => {
        const selected = mode === r.id;
        return <Pressable key={r.id} accessibilityRole="radio" accessibilityState={{ checked: selected, disabled }}
          disabled={disabled} onPress={() => select(r.id)} style={[s.option,selected && s.active]}>
          <View style={s.label}>
            <Ionicons name={r.icon} size={18} color={selected ? colors.primary : colors.textSecondary} />
            <Text style={[styles.label,s.title,selected && s.ink]}>{r.title}</Text>
          </View>
          <Text style={[s.caption,selected && s.ink]}>{onboarding ? r.id === "learner" ? "Tìm gia sư và đặt lịch học phù hợp." : "Chia sẻ kiến thức và nhận yêu cầu dạy." : r.description}</Text>
        </Pressable>;
      })}
    </View>
  </View>;
}

const useStyles = makeStyles(colors => StyleSheet.create({
  group: { gap: spacing.sm, paddingTop: spacing.xs },
  row: { flexDirection: "row", gap: spacing.sm },
  label: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  option: { flex: 1, minHeight: 76, gap: spacing.xs, borderRadius: radius.lg, borderColor: colors.border,
    borderWidth: 1, justifyContent: "center", padding: spacing.smPlus },
  active: { borderColor: colors.primary, borderWidth: 2, padding: spacing.smPlus - 1, backgroundColor: colors.primaryLight },
  title: { color: colors.text, flexShrink: 1 },
  caption: { color: colors.textSecondary, fontSize: typography.fontSize.xs },
  ink: { color: colors.navy },
}));
