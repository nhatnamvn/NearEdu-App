import { makeStyles } from "@/shared/theme/ThemeProvider";
import { StyleSheet, Text, View, type ViewProps } from "react-native";
import { radius, spacing, typography } from "@/shared/theme";

export type BadgeVariant = "neutral" | "primary" | "success" | "warning" | "danger";

export interface BadgeProps extends ViewProps {
  label: string;
  variant?: BadgeVariant;
}

export function Badge({ label, variant = "neutral", style, ...props }: BadgeProps) {
  const appearances = useAppearances();
  const styles = useStyles();
  const { dot, backgroundColor, color } = appearances[variant];
  return (
    <View {...props} style={[styles.badge, { backgroundColor }, style]}>
      <View style={[styles.dot, { backgroundColor: dot }]} />
      <Text style={[styles.label, { color }]}>{label}</Text>
    </View>
  );
}

const useAppearances = makeStyles(colors => ({
  neutral: { dot: colors.textSecondary, backgroundColor: colors.surface, color: colors.text },
  primary: { dot: colors.primary, backgroundColor: colors.primaryLight, color: colors.primary },
  success: { dot: colors.success, backgroundColor: colors.successLight, color: colors.successDark },
  warning: { dot: colors.warning, backgroundColor: colors.warningLight, color: colors.warningDark },
  danger: { dot: colors.error, backgroundColor: colors.errorLight, color: colors.errorDark },
} satisfies Record<BadgeVariant, { dot: string; backgroundColor: string; color: string }>));

const useStyles = makeStyles(colors => StyleSheet.create({
  badge: {
    flexDirection: "row", alignItems: "center", alignSelf: "flex-start", gap: spacing.sm,
    borderWidth: 1, borderColor: colors.border, borderRadius: radius.full,
    paddingHorizontal: spacing.sm, paddingVertical: spacing.xs,
  },
  dot: { width: spacing.sm, height: spacing.sm, borderRadius: radius.full },
  label: { flexShrink: 1, fontSize: typography.fontSize.xs, fontWeight: typography.fontWeight.medium },
}));
