import { makeStyles } from "@/shared/theme/ThemeProvider";
import { StyleSheet } from "react-native";
import { radius, spacing, typography } from "@/shared/theme";

export const useSetupStyles = makeStyles(colors => StyleSheet.create({
  fill: { flex: 1 },
  content: { paddingHorizontal: spacing.md, paddingVertical: spacing.smPlus, gap: spacing.smPlus },
  card: { padding: spacing.smPlus, borderRadius: radius.lg, gap: 10 },
  title: { color: colors.text, fontSize: typography.fontSize.md, fontWeight: "700" },
  note: { color: colors.textSecondary, fontSize: typography.fontSize.xs, lineHeight: 17 },
  error: { color: colors.errorDark, fontSize: typography.fontSize.sm },
  warning: { color: colors.warningDark, fontSize: typography.fontSize.xs, lineHeight: 17 },
  field: { borderRadius: radius.md },
  input: { paddingHorizontal: spacing.smPlus, minHeight: 42, fontSize: typography.fontSize.sm },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  primary: { backgroundColor: colors.secondaryAction, borderRadius: radius.md },
  compact: { flexGrow: 1, flexBasis: 130, borderRadius: radius.md, minHeight: 42, paddingHorizontal: spacing.sm },
  group: { gap: spacing.xs },
}));
