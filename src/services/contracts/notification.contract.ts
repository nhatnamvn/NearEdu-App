import type { ActiveMode } from "@/shared/navigation/types";
import type { ServiceResponse, PaginatedResult } from "@/types/common";
import type {
  AppNotification,
  MarkAllReadInput,
  MarkNotificationReadInput,
  NotificationListParams,
  NotificationReadResult,
} from "@/types/domain";

export interface NotificationService {
  listNotifications(params: NotificationListParams): ServiceResponse<PaginatedResult<AppNotification>>;
  getUnreadCount(mode: ActiveMode): ServiceResponse<number>;
  markRead(input: MarkNotificationReadInput): ServiceResponse<AppNotification>;
  markAllRead(input: MarkAllReadInput): ServiceResponse<NotificationReadResult>;
}
