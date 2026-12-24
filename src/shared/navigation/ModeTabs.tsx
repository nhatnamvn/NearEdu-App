import { makeStyles, useColors } from "@/shared/theme/ThemeProvider";
import { useChatBadge } from "@/features/chat/useChatBadge";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Tabs } from "expo-router/js-tabs";
import { StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { spacing, typography } from "../theme";
import { tabs } from "./tabConfig";
import type { ActiveMode } from "./types";

export function ModeTabs({ mode }: { mode: ActiveMode }) {
  const styles = useStyles();
  const colors = useColors();
  const unread = useChatBadge(mode);
  const { bottom } = useSafeAreaInsets();
  return (
    <Tabs backBehavior="firstRoute" screenOptions={({route})=>({
      tabBarBadge: route.name === "messages" ? unread : undefined,
      headerShown: false,
      tabBarActiveTintColor: colors.primary,
      tabBarInactiveTintColor: colors.textSecondary,
      tabBarLabelPosition: "below-icon",
      tabBarLabelStyle: styles.label,
      tabBarHideOnKeyboard: true,
      tabBarStyle: [styles.bar, { height: spacing.xxl + spacing.smPlus + bottom }],
      tabBarItemStyle: styles.item,
    })}>
      {Object.entries(tabs[mode]).map(([name, tab]) => (
        <Tabs.Screen key={name} name={name} options={{
          title: tab.title,
          tabBarAccessibilityLabel: tab.title,
          tabBarIcon: ({ focused }) => (
            <Ionicons name={focused ? tab.active : tab.inactive} size={spacing.lg} color={focused ? colors.primary : colors.textSecondary} />
          ),
        }} />
      ))}
    </Tabs>
  );
}

const useStyles = makeStyles(colors => StyleSheet.create({
  bar: { backgroundColor: colors.surface, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, elevation: 0, shadowOpacity: 0 },
  item: { paddingVertical: spacing.xs },
  label: { fontFamily: typography.fontFamily.body, fontSize: typography.fontSize.xs, fontWeight: typography.fontWeight.medium },
}));
