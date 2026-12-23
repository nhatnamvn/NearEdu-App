import { useColors } from "@/shared/theme/ThemeProvider";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useFocusEffect, usePathname } from "expo-router";
import { useCallback, useState, type PropsWithChildren } from "react";
import { BackHandler, StyleSheet } from "react-native";
import { Card, Header, IconButton, ScreenContainer, SectionHeader, SettingRow } from "@/shared/components";
import { useActiveMode } from "@/shared/providers/ActiveModeProvider";
import { spacing } from "@/shared/theme";

const tools = [
  { page: "detail", icon: "layers-outline", title: "Thử màn hình con" },
  { page: "showcase", icon: "color-palette-outline", title: "UI Showcase" },
  { page: "states", icon: "file-tray-outline", title: "Common States" },
  { page: "components", icon: "grid-outline", title: "Shared Components" },
] as const;

export function DevelopmentFrame({ title, children }: PropsWithChildren<{ title: string }>) {
  const colors = useColors();
  const { mode, switchMode } = useActiveMode();
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const tutor = mode === "tutor";
  useFocusEffect(useCallback(() => {
    if (!open) return;
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      setOpen(false);
      return true;
    });
    return () => {
      subscription.remove();
      setOpen(false);
    };
  }, [open]));

  return <>
    <Header title={title} mode={mode} actions={
      <IconButton style={styles.action} accessibilityLabel={open ? "Đóng menu phát triển" : "Mở menu phát triển"}
        accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)}
        icon={<Ionicons name={open ? "close" : "code-slash-outline"} size={spacing.lg}
          color={tutor ? colors.white : colors.primary} />} />
    } />
    {open ? (
      <ScreenContainer scroll edges={["left", "right"]} contentContainerStyle={styles.menu}>
        <Card>
          <SectionHeader title="Development Menu" />
          <SettingRow icon="swap-horizontal-outline" title={tutor ? "Chuyển sang Học viên" : "Chuyển sang Gia sư"}
            description={`${tutor ? "Gia sư" : "Học viên"} · ${pathname}`} divider
            onPress={() => { setOpen(false); switchMode(tutor ? "learner" : "tutor"); }} />
          {tools.map(tool => (
            <SettingRow key={tool.page} icon={tool.icon} title={tool.title} onPress={() => {
              setOpen(false);
              router.push({ pathname: "/preview", params: { page: tool.page } });
            }} />
          ))}
        </Card>
      </ScreenContainer>
    ) : children}
  </>;
}

const styles = StyleSheet.create({
  // Keep the development client toolbar clear of our menu button.
  action: { marginRight: spacing.xl },
  menu: { width: "100%", maxWidth: 640, alignSelf: "center" },
});
