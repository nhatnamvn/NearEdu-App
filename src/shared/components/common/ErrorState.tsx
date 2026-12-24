import { RetryStateView, type RetryStateViewProps } from "./RetryStateView";

export interface ErrorStateProps extends Omit<RetryStateViewProps, "tone" | "title"> {
  title?: string;
}

export function ErrorState({
  title = "Đã xảy ra lỗi", description = "Nội dung chưa tải được. Bạn có thể thử lại sau giây lát.",
  ...props
}: ErrorStateProps) {
  return <RetryStateView {...props} tone="error" title={title} description={description} />;
}
