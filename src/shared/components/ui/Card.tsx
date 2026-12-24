import { makeStyles } from "@/shared/theme/ThemeProvider";
import { StyleSheet, View, type ViewProps } from "react-native";
import { layoutSpacing, radius, spacing } from "../../theme";

export type CardProps = ViewProps;

export function Card({ style, ...props }: CardProps) {
  const styles = useStyles();
  return <View {...props} style={[styles.card, style]} />;
}

const useStyles = makeStyles(colors => StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.xl,
    borderColor: colors.border,
    borderWidth: 1,
    padding: layoutSpacing.card,
    gap: spacing.md,
  },
}));
