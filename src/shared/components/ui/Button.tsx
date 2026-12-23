import { makeStyles, useColors } from "@/shared/theme/ThemeProvider";
import type { ReactNode } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type PressableProps, type StyleProp, type TextStyle, type ViewStyle } from "react-native";
import { spacing, radius, typography } from "@/shared/theme";

export type ButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps extends Omit<PressableProps, "children" | "style" | "onPress"> {
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  leadingIcon?: ReactNode;
  labelStyle?: StyleProp<TextStyle>;
  style?: StyleProp<ViewStyle>;
}

export function Button({
  title,
  onPress,
  variant = "primary",
  size = "md",
  loading = false,
  leadingIcon, labelStyle,
  disabled = false,
  accessibilityState,
  style,
  ...props
}: ButtonProps) {
  const styles = useStyles();
  const colors = useColors();
  const inactive = Boolean(disabled || loading);
  const textOnly = variant === "outline" || variant === "ghost";
  const color = disabled ? colors.textDisabled : textOnly ? colors.primary : colors.onAction;
  return (
    <Pressable
      hitSlop={size === "sm" ? spacing.xs : undefined}
      {...props}
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      aria-busy={loading}
      accessibilityState={{ ...accessibilityState, disabled: inactive, busy: loading }}
      style={({ pressed }) => [
        styles.button,
        styles[variant],
        styles[size],
        style,
        pressed && (variant === "primary" ? styles.primaryPressed : textOnly ? styles.lightPressed : styles.pressed),
        disabled && variant !== "ghost" && styles.disabled,
      ]}
    >
      {loading && <ActivityIndicator accessible={false} size="small" color={color} />}
      {!loading && leadingIcon != null && (
        <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {leadingIcon}
        </View>
      )}
      <Text style={[styles.text, { color }, labelStyle]}>{title}</Text>
    </Pressable>
  );
}


const useStyles = makeStyles(colors => StyleSheet.create({
  button: {
    flexDirection: "row",
    gap: spacing.sm,
    borderRadius: radius.lg,
    alignItems: "center",
    justifyContent: "center",
  },
  primary: { backgroundColor: colors.primaryAction },
  secondary: { backgroundColor: colors.secondaryAction },
  outline: { borderColor: colors.primary, borderWidth: 1 },
  ghost: {},
  danger: { backgroundColor: colors.dangerAction },
  sm: { minHeight: spacing.xlPlus, paddingHorizontal: spacing.md, paddingVertical: spacing.xs, },
  md: { minHeight: 44, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, },
  lg: { minHeight: spacing.xxl, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, },
  text: {
    fontFamily: typography.fontFamily.body,
    flexShrink: 1,
    textAlign: "center",
    fontSize: typography.fontSize.md,
    fontWeight: typography.fontWeight.semibold,
  },
  primaryPressed: { backgroundColor: colors.pressed },
  lightPressed: { backgroundColor: colors.primaryLight },
  pressed: { opacity: 0.9 },
  disabled: { backgroundColor: colors.disabled, borderColor: colors.disabled },
}));
