import type { ErrorStateProps } from "./ErrorState";
import { RetryStateView } from "./RetryStateView";

export type NoConnectionProps = ErrorStateProps;

export function NoConnection({
  title = "Không có kết nối", description = "Hãy kiểm tra Wi-Fi hoặc dữ liệu di động rồi thử lại.",
  loadingLabel = "Đang kết nối lại…", ...props
}: NoConnectionProps) {
  return (
    <RetryStateView
      {...props}
      tone="offline"
      title={title}
      description={description}
      loadingLabel={loadingLabel}
    />
  );
}
