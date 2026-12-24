import { makeStyles, useColors } from "@/shared/theme/ThemeProvider";
import { useId, useState, type ComponentPropsWithRef, type ReactNode } from "react";
import { StyleSheet, Text, TextInput, View, type StyleProp, type TextInputProps, type ViewStyle } from "react-native";
import { radius, spacing, typography } from "@/shared/theme";

export interface InputProps extends TextInputProps {
  "aria-describedby"?: string;
  ref?: ComponentPropsWithRef<typeof TextInput>["ref"];
  label?: string;
  error?: string;
  disabled?: boolean;
  fieldStyle?: StyleProp<ViewStyle>;
  containerStyle?: StyleProp<ViewStyle>;
  startAdornment?: ReactNode;
  endAdornment?: ReactNode;
}

export function Input({
  ref, label, error, disabled = false, editable = true, readOnly, startAdornment, endAdornment,
  fieldStyle, containerStyle, style, accessibilityLabel, accessibilityHint, accessibilityState,
  onFocus, onBlur, "aria-describedby": describedBy, ...props
}: InputProps) {
  const styles = useStyles();
  const colors = useColors();
  const [focused, setFocused] = useState(false);
  const errorId = useId();
  const locked = disabled || !editable || readOnly === true;
  return (
    <View style={[styles.container, containerStyle]}>
      {label && <Text style={styles.label}>{label}</Text>}
      <View style={[styles.field, fieldStyle, focused && styles.focused, !!error && styles.invalid, disabled && styles.disabled]}>
        {startAdornment}
        <TextInput
          underlineColorAndroid={colors.transparent}
          placeholderTextColor={disabled ? colors.textDisabled : colors.placeholder}
          {...props}
          ref={ref}
          editable={!locked}
          readOnly={locked}
          accessibilityLabel={accessibilityLabel ?? label}
          accessibilityHint={[accessibilityHint, error].filter(Boolean).join(". ") || undefined}
          accessibilityState={{ ...accessibilityState, disabled }}
          aria-disabled={disabled}
          aria-describedby={error ? [describedBy, errorId].filter(Boolean).join(" ") : describedBy}
          aria-invalid={Boolean(error)}
          onFocus={(event) => { setFocused(true); onFocus?.(event); }}
          onBlur={(event) => { setFocused(false); onBlur?.(event); }}
          style={[styles.input, disabled && styles.disabledText, style]}
        />
        {endAdornment}
      </View>
      {!!error && <Text nativeID={errorId} accessibilityRole="alert" style={styles.error}>{error}</Text>}
    </View>
  );
}

const useStyles = makeStyles(colors => StyleSheet.create({
  container: { gap: spacing.xs },
  label: { color: colors.text, fontSize: typography.fontSize.sm, fontWeight: typography.fontWeight.semibold },
  field: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.input,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.lg,
  },
  input: {
    flex: 1, minWidth: 0, minHeight: spacing.xxl,
    paddingHorizontal: spacing.md, paddingVertical: spacing.sm,
    color: colors.text, fontSize: typography.fontSize.md,
  },
  focused: { borderColor: colors.borderFocus },
  invalid: { borderColor: colors.error },
  disabled: { backgroundColor: colors.disabled },
  disabledText: { color: colors.textDisabled },
  error: { color: colors.errorDark, fontSize: typography.fontSize.sm },
}));
