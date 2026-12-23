import { makeStyles } from "@/shared/theme/ThemeProvider";
import { StyleSheet, View, type ViewProps } from "react-native";

export interface DividerProps extends ViewProps {
  orientation?: "horizontal" | "vertical";
}

export function Divider({ orientation = "horizontal", style, ...props }: DividerProps) {
  const styles = useStyles();
  return <View {...props} style={[styles.line, styles[orientation], style]} />;
}

const useStyles = makeStyles(colors => StyleSheet.create({
  line: { alignSelf: "stretch", backgroundColor: colors.divider },
  horizontal: { height: StyleSheet.hairlineWidth },
  vertical: { width: StyleSheet.hairlineWidth },
}));
