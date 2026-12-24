import { makeStyles, useColors } from "@/shared/theme/ThemeProvider";
import { ActivityIndicator, StyleSheet, Text, View, type ActivityIndicatorProps, type ViewProps } from "react-native";
import { spacing, typography } from "../../theme";

export interface LoadingProps extends ViewProps {
  label?: string;
  size?: ActivityIndicatorProps["size"];
}

export function Loading({ label = "Đang tải…", size = "small", style, ...props }: LoadingProps) {
  const styles = useStyles();
  const colors = useColors();
  return (
    <View {...props} accessible accessibilityRole="progressbar" accessibilityLabel={label}
      aria-busy accessibilityState={{ busy: true }} style={[styles.loading, style]}>
      <ActivityIndicator accessible={false} size={size} color={colors.primary} />
      <Text style={styles.label}>{label}</Text>
    </View>
  );
}

const useStyles = makeStyles(colors => StyleSheet.create({
  loading: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.sm, padding: spacing.md },
  label: { flexShrink: 1, color: colors.textSecondary, fontSize: typography.fontSize.sm },
}));
