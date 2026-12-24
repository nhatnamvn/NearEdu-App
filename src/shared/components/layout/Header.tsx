import { makeStyles, useColors } from "@/shared/theme/ThemeProvider";
import Ionicons from "@expo/vector-icons/Ionicons";
import type { ReactNode } from "react";
import { StyleSheet, Text, type ViewProps } from "react-native";
import { spacing, typography } from "@/shared/theme";
import { SafeAreaView } from "react-native-safe-area-context";
import type { ActiveMode } from "../../navigation/types";
import { IconButton } from "../ui/IconButton";
import { Row } from "./Row";

export interface HeaderProps extends ViewProps {
  title: string;
  inverse?: boolean;
  mode?: ActiveMode;
  onBack?: () => void;
  backLabel?: string;
  actions?: ReactNode;
}

export function Header({ title, mode, inverse = mode === "tutor", onBack, backLabel = "Quay lại", actions, style, ...props }: HeaderProps) {
  const styles = useStyles();
  const colors = useColors();
  const bar = (
    <Row {...props} gap={spacing.sm} style={[styles.bar, mode && styles.main, style]}>
      {onBack && <IconButton accessibilityLabel={backLabel} onPress={onBack} icon={<Ionicons name="arrow-back" size={spacing.lg} color={inverse ? colors.white : colors.text} />} />}
      <Text accessibilityRole="header" style={[styles.title, inverse && styles.inverse]}>{title}</Text>
      {actions}
    </Row>
  );
  if (!mode) return bar;
  return (
    <SafeAreaView edges={["top", "left", "right"]} style={inverse ? styles.navy : styles.light}>
      {bar}
    </SafeAreaView>
  );
}

const useStyles = makeStyles(colors => StyleSheet.create({
  bar: { minHeight: spacing.xxl, backgroundColor: colors.transparent },
  main: { minHeight: spacing.xxl + spacing.sm, paddingHorizontal: spacing.lg },
  navy: { backgroundColor: colors.secondaryAction },
  light: { backgroundColor: colors.surface },
  inverse: { color: colors.white },
  title: { fontFamily: typography.fontFamily.heading, flex: 1, color: colors.text, fontSize: typography.fontSize.xl, fontWeight: typography.fontWeight.bold },

}));
