import { useColors } from "@/shared/theme/ThemeProvider";
import type { ReactNode } from "react";
import Ionicons from "@expo/vector-icons/Ionicons";
import { EmptyState } from "../components/common/EmptyState";
import { Header, ScreenContainer } from "../components/layout";
import { spacing } from "../theme";
import { tabs } from "./tabConfig";
import type { ActiveMode, TabName } from "./types";

const DevFrame = __DEV__
  ? (require("@/dev/DevelopmentFrame") as typeof import("@/dev/DevelopmentFrame")).DevelopmentFrame
  : null;

export function NavigationPlaceholder({ mode, name, action }: { mode: ActiveMode; name: TabName; action?: ReactNode }) {
  const colors = useColors();
  const tab = tabs[mode][name];
  const content = (
    <ScreenContainer edges={["left", "right"]} padding={0}>
      <EmptyState action={action} variant="fullscreen" title={tab.title} description="Chức năng đang được phát triển."
        icon={<Ionicons name={tab.inactive} size={spacing.xl} color={colors.primary} />} />
    </ScreenContainer>
  );
  if (DevFrame) return <DevFrame title={tab.title}>{content}</DevFrame>;
  return <><Header title={tab.title} mode={mode} />{content}</>;
}
