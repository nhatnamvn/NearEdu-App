import { useColors } from "@/shared/theme/ThemeProvider";
import Ionicons from "@expo/vector-icons/Ionicons";
import { spacing } from "../../theme";
import { Button } from "../ui/Button";
import { Loading } from "./Loading";
import { StateView, type StateViewProps } from "./StateView";

export interface RetryStateViewProps extends Omit<StateViewProps, "tone"> {
  tone: "error" | "offline";
  onRetry?: () => void;
  retryLabel?: string;
  loading?: boolean;
  loadingLabel?: string;
}

export function RetryStateView({
  onRetry, retryLabel = "Thử lại", loading = false, loadingLabel = "Đang thử lại…", ...props
}: RetryStateViewProps) {
  const colors = useColors();
  let action = props.action;
  if (onRetry) {
    action = (
      <Button
        size="sm"
        title={loading ? loadingLabel : retryLabel}
        leadingIcon={
          <Ionicons name="refresh"
            size={spacing.md} color={colors.white} />
        }
        loading={loading}
        onPress={onRetry}
      />
    );
  } else if (loading) {
    action = <Loading label={loadingLabel} />;
  }
  return <StateView accessibilityLiveRegion="polite" {...props} action={action} />;
}
