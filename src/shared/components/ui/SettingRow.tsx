import { makeStyles, useColors } from "@/shared/theme/ThemeProvider";
import Ionicons from "@expo/vector-icons/Ionicons";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { radius, spacing, typography } from "../../theme";
import { Divider } from "./Divider";

export interface SettingRowProps {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  description?: string;
  value?: string;
  rightElement?: ReactNode;
  onPress?: () => void;
  showChevron?: boolean;
  disabled?: boolean;
  destructive?: boolean;
  divider?: boolean;
}

export function SettingRow({
  icon, title, description, value, rightElement, onPress, disabled = false, destructive,
  showChevron = !!onPress && !destructive && rightElement == null, divider,
}: SettingRowProps) {
  const styles = useStyles();
  const colors = useColors();
  const content = <>
    <View style={[styles.icon, destructive && styles.danger]}>
      <Ionicons name={icon} size={spacing.mdPlus} color={destructive ? colors.errorDark : colors.primary} />
    </View>
    <View style={styles.copy}>
      <Text style={[styles.title, destructive && styles.red]}>{title}</Text>
      {!!description && <Text style={styles.detail}>{description}</Text>}
    </View>
    {!!value && <Text style={[styles.detail, styles.value]}>{value}</Text>}
    {showChevron && <Ionicons name="chevron-forward" size={spacing.mdPlus} color={colors.textSecondary} />}
  </>;
  return (
    <>
      <View style={[styles.row, disabled && styles.dim]}>
        {onPress ? (
          <Pressable accessibilityRole="button" disabled={disabled} accessibilityState={{ disabled }} onPress={onPress}
            style={({ pressed }) => [styles.main, pressed && styles.pressed]}>{content}</Pressable>
        ) : <View style={styles.main}>{content}</View>}
        {rightElement != null && (
          <View pointerEvents={disabled ? "none" : "auto"} accessibilityElementsHidden={disabled}
            importantForAccessibility={disabled ? "no-hide-descendants" : "auto"}>{rightElement}</View>
        )}
      </View>
      {divider && <Divider />}
    </>
  );
}

const useStyles = makeStyles(colors => StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  main: { flex: 1, minHeight: spacing.xxl, paddingVertical: spacing.sm, flexDirection: "row",
    gap: spacing.smPlus, alignItems: "center", borderRadius: radius.lg },
  copy: { flex: 1, gap: spacing.xs },
  icon: { padding: spacing.sm, backgroundColor: colors.skyWash, borderRadius: radius.lg },
  title: { color: colors.text, fontSize: typography.fontSize.md, fontWeight: typography.fontWeight.medium },
  detail: { color: colors.textSecondary, fontSize: typography.fontSize.sm },
  value: { maxWidth: "36%", textAlign: "right" },
  red: { color: colors.errorDark },
  danger: { backgroundColor: colors.errorLight },
  pressed: { backgroundColor: colors.background },
  dim: { opacity: 0.45 },
}));
