import { useColors } from "@/shared/theme/ThemeProvider";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback } from "react";
import { BackHandler } from "react-native";
import { EmptyState, Header, ScreenContainer } from "@/shared/components";
import { home } from "@/shared/navigation/routes";
import { useActiveMode } from "@/shared/providers/ActiveModeProvider";
import { spacing } from "@/shared/theme";
import { StatesPreview } from "./StatesPreview";
import { UIShowcaseScreen } from "./UIShowcaseScreen";

export function PreviewScreen() {
  const colors = useColors();
  const { page } = useLocalSearchParams<{ page?: string }>();
  const { mode } = useActiveMode();
  const back = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace(home[mode]);
  }, [mode]);

  useFocusEffect(useCallback(() => {
    if (router.canGoBack()) return;
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      back();
      return true;
    });
    return () => subscription.remove();
  }, [back]));

  if (page === "showcase" || page === "components") {
    return <><UIShowcaseScreen onBack={back} componentsOnly={page === "components"} /></>;
  }

  const states = page === "states";
  return <>
    <Header mode={mode} title={states ? "Common States" : "Màn hình con"} onBack={back} />
    <ScreenContainer edges={["left", "right", "bottom"]} scroll={states}>
      {states ? <StatesPreview /> : (
        <EmptyState variant="fullscreen" title="Kiểm tra điều hướng"
          description="Quay lại để kiểm tra tab nguồn."
          icon={<Ionicons name="layers-outline" size={spacing.xl} color={colors.primary} />} />
      )}
    </ScreenContainer>
  </>;
}
