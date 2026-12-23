import { makeStyles } from "@/shared/theme/ThemeProvider";
import { Pressable, StyleSheet, Text, View, type PressableProps } from "react-native";
import { radius, spacing, typography } from "@/shared/theme";

export interface ChoiceControlProps extends Omit<PressableProps, "children"> {
  label: string;
  checked: boolean;
  compact?: boolean;
  kind: "checkbox" | "radio";
}

export function ChoiceControl({ kind, label, checked, compact, disabled, accessibilityState, style, ...props }: ChoiceControlProps) {
  const styles = useStyles();
  return (
    <Pressable
      accessibilityLabel={label}
      {...props}
      accessibilityRole={kind}
      aria-checked={checked}
      accessibilityState={{ ...accessibilityState, checked, disabled: Boolean(disabled) }}
      disabled={disabled}
      style={(state) => [styles.control, typeof style === "function" ? style(state) : style,
        state.pressed && styles.dimmed]}
    >
      <View style={[styles.mark, compact && styles.compactMark, kind === "radio" && styles.round, checked && styles.checked,
        disabled && (checked ? styles.disabledChecked : styles.disabledMark)]}>
        {checked && (kind === "radio" ? <View style={styles.dot} /> : <View style={styles.tick} />)}
      </View>
      <Text style={[styles.label, compact && styles.compactLabel, disabled && styles.disabledLabel]}>{label}</Text>
    </Pressable>
  );
}

const useStyles = makeStyles(colors => StyleSheet.create({
  control: { flexDirection: "row", alignItems: "center", gap: spacing.sm, minHeight: spacing.xxl },
  dimmed: { opacity: 0.8 },
  mark: {
    width: spacing.lg, height: spacing.lg, borderRadius: radius.sm, borderWidth: 2,
    borderColor: colors.textSecondary, alignItems: "center", justifyContent: "center",
  },
  compactMark: { width: spacing.mdPlus, height: spacing.mdPlus },
  compactLabel: { fontSize: typography.fontSize.sm, lineHeight: typography.lineHeight.sm },
  checked: { backgroundColor: colors.primaryAction, borderColor: colors.primary },
  disabledMark: { borderColor: colors.disabled },
  disabledChecked: { backgroundColor: colors.textDisabled, borderColor: colors.textDisabled },
  disabledLabel: { color: colors.textDisabled },
  round: { borderRadius: radius.full },
  dot: { width: spacing.sm, height: spacing.sm, borderRadius: radius.full, backgroundColor: colors.white },
  tick: {
    width: spacing.sm, height: 12, borderColor: colors.white, borderRightWidth: 2,
    borderBottomWidth: 2, transform: [{ rotate: "45deg" }],
  },
  label: { flexShrink: 1, color: colors.text, fontSize: typography.fontSize.md },
}));
