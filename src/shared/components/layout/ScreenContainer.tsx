import { useColors } from "@/shared/theme/ThemeProvider";
import type { ComponentPropsWithRef } from "react";
import { ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { SafeAreaView, type SafeAreaViewProps } from "react-native-safe-area-context";
import { layoutSpacing } from "../../theme";

export interface ScreenContainerProps extends SafeAreaViewProps {
  scroll?: boolean;
  padding?: number;
  backgroundColor?: ViewStyle["backgroundColor"];
  contentContainerStyle?: StyleProp<ViewStyle>;
  scrollViewProps?: Omit<ComponentPropsWithRef<typeof ScrollView>, "children" | "contentContainerStyle">;
}

export function ScreenContainer({
  scroll = false, padding = layoutSpacing.screen, backgroundColor,
  contentContainerStyle, scrollViewProps, children, style, ...props
}: ScreenContainerProps) {
  const colors = useColors();
  const contentStyle = [{ padding }, contentContainerStyle];
  return (
    <SafeAreaView {...props} style={[styles.screen, { backgroundColor: backgroundColor ?? colors.background }, style]}>
      {scroll ? (
        <ScrollView keyboardShouldPersistTaps="handled" {...scrollViewProps} contentContainerStyle={[styles.scrollContent, contentStyle]}>
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.screen, contentStyle]}>{children}</View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scrollContent: { flexGrow: 1 },
});
