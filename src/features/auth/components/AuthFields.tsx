import { makeStyles, useColors } from "@/shared/theme/ThemeProvider";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useContext } from "react";
import { RevealField } from "./AuthLayout";
import { StyleSheet } from "react-native";
import { Input, PasswordInput, type InputProps, type PasswordInputProps } from "@/shared/components";
import { spacing, typography } from "@/shared/theme";

function FieldIcon({ name }: { name: "mail-outline" | "lock-closed-outline" }) {
  const styles = useStyles();
  const colors = useColors();
  return <Ionicons name={name} size={19} style={styles.icon} color={colors.textSecondary} />;
}

export function Field({ login, ...props }: InputProps & { login?: boolean }) {
  const styles = useStyles();
  const reveal = useContext(RevealField);
  return <Input onFocus={reveal} autoCorrect={false} autoCapitalize="none" {...props}
    fieldStyle={styles.field} style={[styles.text, login && styles.login]}
    startAdornment={login ? <FieldIcon name="mail-outline" /> : undefined} />;
}

export function PasswordField({ login, plain, ...props }: PasswordInputProps & { login?: boolean; plain?: boolean }) {
  const styles = useStyles();
  const reveal = useContext(RevealField);
  return <PasswordInput onFocus={reveal} iconToggle placeholder="••••••••" autoComplete={login ? "current-password" : "new-password"}
    fieldStyle={styles.field} style={[styles.text, !plain && styles.withIcon, login && styles.login]}
    startAdornment={!plain && <FieldIcon name="lock-closed-outline" />} {...props} />;
}

const useStyles = makeStyles(colors => StyleSheet.create({
  field: { backgroundColor: colors.background },
  text: { minHeight: 42, fontSize: typography.fontSize.sm },
  withIcon: { paddingLeft: spacing.sm },
  login: { minHeight: 46, paddingLeft: spacing.sm },
  icon: { marginLeft: spacing.smPlus },
}));
