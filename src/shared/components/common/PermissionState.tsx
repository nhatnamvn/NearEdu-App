import { useColors } from "@/shared/theme/ThemeProvider";
import Ionicons from "@expo/vector-icons/Ionicons";
import { spacing } from "../../theme";
import { Column } from "../layout/Column";
import { Button } from "../ui/Button";
import { StateView } from "./StateView";

type Action = { label: string; onPress: () => void };
export interface PermissionStateProps {
  title: string;
  compact?: boolean;
  description: string;
  icon: keyof typeof Ionicons.glyphMap;
  primaryAction: Action;
  secondaryAction?: Action;
}

export function PermissionState({ compact, title, description, icon, primaryAction, secondaryAction }: PermissionStateProps) {
  const colors = useColors();
  return (
    <StateView variant={compact ? "compact" : "default"} title={title} description={description}
      icon={<Ionicons name={icon} size={spacing.xl} color={colors.primary} />}
      action={<Column gap={spacing.sm}>
        <Button title={primaryAction.label} onPress={primaryAction.onPress} />
        {secondaryAction && <Button title={secondaryAction.label} onPress={secondaryAction.onPress} variant="ghost" />}
      </Column>} />
  );
}
