import { makeStyles } from "@/shared/theme/ThemeProvider";
import Ionicons from "@expo/vector-icons/Ionicons";
import type { ReactNode } from "react";
import { StyleSheet, Text, View, type ViewProps } from "react-native";
import { radius, spacing, typography } from "../../theme";

export type StateViewVariant = "compact" | "default" | "fullscreen";
type StateTone = "empty" | "error" | "offline";

export interface StateViewProps extends ViewProps {
  title: string;
  description?: string;
  icon?: ReactNode;
  action?: ReactNode;
  tone?: StateTone;
  variant?: StateViewVariant;
}

export function StateView({
  tone = "empty", variant = "default", title, description, icon, action, style, ...props
}: StateViewProps) {
  const appearances = useAppearances();
  const styles = useStyles();
  const compact = variant === "compact";
  const { symbol, ink, backgroundColor } = appearances[tone];

  return (
    <View {...props} style={[styles.container, styles[variant], style]}>
      <View
        aria-hidden
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[styles.iconWell, compact && styles.compactIconWell, { backgroundColor }]}
      >
        {icon ?? <Ionicons name={symbol} color={ink} size={compact ? spacing.lg : spacing.xl} />}
      </View>
      <View style={[styles.content, compact && styles.compactContent]}>
        <Text accessibilityRole="header" style={[styles.title, compact && styles.compactTitle]}>
          {title}
        </Text>
        {!!description && (
          <Text style={[styles.description, compact && styles.compactDescription]}>{description}</Text>
        )}
        {!!action && <View style={styles.action}>{action}</View>}
      </View>
    </View>
  );
}

const useAppearances = makeStyles(colors => ({
  empty: {
    symbol: "folder-open-outline",
    ink: colors.primary, backgroundColor: colors.primaryLight,
  },
  error: {
    symbol: "warning-outline",
    ink: colors.errorMuted, backgroundColor: colors.errorLight,
  },
  offline: {
    symbol: "cloud-offline-outline",
    ink: colors.warningMuted, backgroundColor: colors.warningLight,
  },
} satisfies Record<StateTone, { symbol: keyof typeof Ionicons.glyphMap; ink: string; backgroundColor: string }>));

const useStyles = makeStyles(colors => StyleSheet.create({
  container: { alignSelf: "stretch", alignItems: "center", gap: spacing.md },
  default: { paddingHorizontal: spacing.md, paddingVertical: spacing.xl },
  fullscreen: { flexGrow: 1, justifyContent: "center", padding: spacing.lg },
  compact: {
    flexDirection: "row", alignItems: "flex-start", gap: spacing.md,
    paddingVertical: spacing.sm, paddingHorizontal: spacing.xs,
  },
  iconWell: { alignItems: "center", justifyContent: "center", padding: spacing.md, borderRadius: radius.xxl },
  compactIconWell: { padding: spacing.sm, borderRadius: radius.lg },
  content: {
    width: "100%", maxWidth: typography.shortTextMaxWidth,
    alignItems: "center", gap: spacing.xs,
  },
  compactContent: { flex: 1, minWidth: 0, width: "auto", alignItems: "flex-start" },
  title: {
    color: colors.text, fontSize: typography.fontSize.xl, lineHeight: typography.lineHeight.xl,
    fontWeight: typography.fontWeight.bold, textAlign: "center",
  },
  compactTitle: { fontSize: typography.fontSize.lg, lineHeight: typography.lineHeight.lg, textAlign: "left" },
  description: {
    color: colors.textSecondary, fontSize: typography.fontSize.md,
    lineHeight: typography.lineHeight.md, textAlign: "center",
  },
  compactDescription: { fontSize: typography.fontSize.sm, lineHeight: typography.lineHeight.sm, textAlign: "left" },
  action: { maxWidth: "100%", marginTop: spacing.sm },
}));
