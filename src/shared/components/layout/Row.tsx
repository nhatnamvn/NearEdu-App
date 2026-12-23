import { StyleSheet, View, type ViewProps, type ViewStyle } from "react-native";

export interface RowProps extends ViewProps {
  gap?: ViewStyle["gap"];
}

export function Row({ gap, style, ...props }: RowProps) {
  return <View {...props} style={[styles.row, { gap }, style]} />;
}

const styles = StyleSheet.create({ row: { flexDirection: "row", alignItems: "center" } });
