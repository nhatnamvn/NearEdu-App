import { StyleSheet, View, type ViewProps, type ViewStyle } from "react-native";

export interface ColumnProps extends ViewProps {
  gap?: ViewStyle["gap"];
}

export function Column({ gap, style, ...props }: ColumnProps) {
  return <View {...props} style={[styles.column, { gap }, style]} />;
}

const styles = StyleSheet.create({ column: { flexDirection: "column" } });
