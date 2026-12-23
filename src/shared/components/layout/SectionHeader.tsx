import { makeStyles } from "@/shared/theme/ThemeProvider";
import type { ReactNode } from "react";
import { StyleSheet, Text, type ViewProps } from "react-native";
import { spacing, typography } from "../../theme";
import { Row } from "./Row";

export interface SectionHeaderProps extends ViewProps {
  title: string;
  action?: ReactNode;
}

export function SectionHeader({ title, action, style, ...props }: SectionHeaderProps) {
  const styles = useStyles();
  return (
    <Row {...props} gap={spacing.sm} style={style}>
      <Text accessibilityRole="header" style={styles.title}>{title}</Text>
      {action}
    </Row>
  );
}

const useStyles = makeStyles(colors => StyleSheet.create({
  title: { flex: 1, color: colors.text, fontSize: typography.fontSize.lg, fontWeight: typography.fontWeight.semibold },
}));
