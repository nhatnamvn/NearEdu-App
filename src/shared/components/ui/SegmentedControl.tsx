import { makeStyles } from "@/shared/theme/ThemeProvider";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { radius, spacing, typography } from "../../theme";

export type Segment<T> = { label: string; value: T; badgeCount?: number; disabled?: boolean };
export interface SegmentedControlProps<T extends string | number> {
  options: readonly Segment<T>[];
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
  variant?: "pill" | "underline";
}

export function SegmentedControl<T extends string | number>({
  options, value, onChange, disabled, variant = "pill",
}: SegmentedControlProps<T>) {
  const styles = useStyles();
  const pill = variant === "pill";
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityRole="tablist"
      style={styles.scroll} contentContainerStyle={[styles.track, pill && styles.pills]}>
      {options.map(option => {
        const active = option.value === value;
        const locked = !!(disabled || option.disabled);
        return (
          <Pressable key={option.value} accessibilityRole="tab" accessibilityState={{ selected: active, disabled: locked }}
            disabled={locked} onPress={() => { if (!active) onChange(option.value); }}
            style={({ pressed }) => [styles.item, pill ? styles.pill : styles.line,
              active && (pill ? styles.filled : styles.underlined), (locked || pressed) && styles.dim]}>
            <Text style={[styles.label, active && (pill ? styles.white : styles.primary)]}>{option.label}</Text>
            {option.badgeCount != null && <View style={styles.count}>
              <Text style={styles.number}>{option.badgeCount}</Text>
            </View>}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const useStyles = makeStyles(colors => StyleSheet.create({
  scroll: { flexGrow: 0 },
  track: { flexGrow: 1 },
  pills: { padding: spacing.xs, backgroundColor: colors.skyWash, borderRadius: radius.full },
  item: { flexGrow: 1, flexDirection: "row", justifyContent: "center", alignItems: "center",
    gap: spacing.xs, minHeight: spacing.xxl, paddingHorizontal: spacing.sm, paddingVertical: spacing.sm },
  line: { borderBottomColor: colors.border, borderBottomWidth: 2 },
  underlined: { borderBottomColor: colors.primary },
  pill: { borderRadius: radius.full },
  filled: { backgroundColor: colors.primaryAction },
  dim: { opacity: 0.45 },
  label: { fontWeight: typography.fontWeight.semibold, fontSize: typography.fontSize.sm, color: colors.textSecondary },
  white: { color: colors.white },
  primary: { color: colors.primary },
  count: { borderRadius: radius.full, backgroundColor: colors.surface, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs },
  number: { fontSize: typography.fontSize.xs, color: colors.primaryDark },
}));
