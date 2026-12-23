import { makeStyles } from "@/shared/theme/ThemeProvider";
import { StyleSheet, View, type DimensionValue, type ViewProps } from "react-native";
import { radius, spacing } from "../../theme";

export interface SkeletonProps extends ViewProps {
  width?: DimensionValue;
  height?: DimensionValue;
}

export function Skeleton({ width = "100%", height = spacing.md, style, ...props }: SkeletonProps) {
  const styles = useStyles();
  return (
    <View {...props} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      style={[styles.placeholder, { width, height }, style]} />
  );
}

const useStyles = makeStyles(colors => StyleSheet.create({
  placeholder: { backgroundColor: colors.skeleton, borderRadius: radius.md },
}));
