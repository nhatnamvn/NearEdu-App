import type { ReactNode } from "react";
import { Pressable, StyleSheet, type PressableProps } from "react-native";
import { radius, spacing } from "../../theme";

export interface IconButtonProps extends Omit<PressableProps, "children"> {
  icon: ReactNode;
  accessibilityLabel: string;
}

export function IconButton({ icon, accessibilityLabel, disabled, accessibilityState, style, ...props }: IconButtonProps) {
  return (
    <Pressable
      {...props}
      disabled={disabled}
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="button"
      accessibilityState={{ ...accessibilityState, disabled: Boolean(disabled) }}
      style={(state) => [
        styles.button,
        typeof style === "function" ? style(state) : style,
        (state.pressed || disabled) && styles.dimmed,
      ]}
    >
      {icon}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: spacing.xxl,
    minWidth: spacing.xxl,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  dimmed: { opacity: 0.5 },
});
