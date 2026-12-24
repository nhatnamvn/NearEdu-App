import { makeStyles } from "@/shared/theme/ThemeProvider";
import { useState } from "react";
import { Platform, StyleSheet, Text, TextInput, View } from "react-native";
import { radius, spacing } from "@/shared/theme";
import type { InputProps } from "@/shared/components";
import { digits } from "../utils/validation";
import { Field } from "./AuthFields";
import { InlineError } from "./AuthLayout";

// One native field preserves leading zeroes, paste and backspace across all six cells.
export function OtpInput({ boxed, onChangeText, value = "", error, disabled, ...rest }: InputProps & { boxed?: boolean }) {
  const s = useStyles();
  const [focus, setFocus] = useState(false);
  const input: InputProps = {
    ...rest, value, keyboardType: "number-pad", autoComplete: Platform.OS === "android" ? "sms-otp" : "one-time-code",
    textContentType: "oneTimeCode", accessibilityLabel: "Mã OTP 6 số",
    onChangeText: text => onChangeText?.(digits(text)),
  };
  if (!boxed) return <Field {...input} label="Mã OTP 6 số" placeholder="Nhập mã 6 chữ số" disabled={disabled} error={error} />;
  return <View style={s.group}>
    <View>
      <View style={s.row} pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        {Array.from({ length: 6 }, (_,i) =>
          <View key={i} style={[s.cell,disabled && s.disabled,focus && i === Math.min(value.length,5) && s.active,!!error && s.invalid]}>
            <Text style={s.number}>{value[i]}</Text>
          </View>)}
      </View>
      <TextInput {...input} editable={!disabled} aria-invalid={!!error} accessibilityState={{ disabled }} accessibilityHint={error}
        style={s.overlay} caretHidden selection={{ start: value.length, end: value.length }}
        onFocus={() => setFocus(true)} onBlur={() => setFocus(false)} />
    </View>
    <InlineError message={error} />
  </View>;
}
const useStyles = makeStyles(colors => StyleSheet.create({
  group: { gap: spacing.xs },
  row: { flexDirection: "row", gap: spacing.sm },
  cell: { flex: 1, aspectRatio: 1, maxHeight: 48, backgroundColor: colors.background, borderWidth: 1,
    borderColor: colors.border, borderRadius: radius.lg, alignItems: "center", justifyContent: "center" },
  active: { borderColor: colors.primary, borderWidth: 2, backgroundColor: colors.surface },
  disabled: { backgroundColor: colors.disabled },
  invalid: { borderColor: colors.error },
  number: { fontSize: 22, fontWeight: "600", color: colors.text },
  overlay: { ...StyleSheet.absoluteFill, opacity: 0, color: colors.transparent, backgroundColor: colors.transparent },
}));
