import { StateView, type StateViewProps } from "./StateView";

export type EmptyStateProps = Omit<StateViewProps, "tone">;

export function EmptyState({ description = "Nội dung mới sẽ xuất hiện ở đây.", ...props }: EmptyStateProps) {
  return <StateView {...props} tone="empty" description={description} />;
}
