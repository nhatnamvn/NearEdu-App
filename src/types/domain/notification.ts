import type { EntityId, ISODateTime, MutationInput, PaginationParams, Versioned } from "../common";
import type { ActiveMode } from "@/shared/navigation/types";
import type { CancellationResponse } from "./session";

/** Both responses act on the cancellation referenced by the notification target. */
export type NotificationAction = "open" | CancellationResponse;

type Targets = {
  booking: { bookingId: EntityId };
  session: { sessionId: EntityId };
  cancellation: { cancellationId: EntityId; sessionId: EntityId };
  review: { reviewId: EntityId; sessionId: EntityId };
  appeal: { appealId: EntityId };
  verification: { verificationId: EntityId };
  conversation: { conversationId: EntityId };
};

export type NotificationType = keyof Targets;
export type NotificationTarget = {
  [K in NotificationType]: {
    kind: K;
    target: Targets[K];
    /** Projection only. Check the source entity before acting. */
    actions?: readonly (K extends "cancellation" ? NotificationAction : "open")[];
  }
}[NotificationType];

export type NotificationReadStatus = "read" | "unread";

export type AppNotification = NotificationTarget & Versioned & {
  readonly id: EntityId;
  recipientId: EntityId;
  mode: ActiveMode;
  createdAt: ISODateTime;
  title?: string;
  body?: string;
  /** Service projection only, never persisted as authorization. */
  destination?: "result" | "requests" | "history" | "profile" | {sessionId:string} | {conversationId:string};
  startsAt?: ISODateTime;
  cancellation?: import("./session").CancellationRequest;
  summary?: string;
  event?: "accepted" | "rejected" | "cancelled" | "absence";
} & (
  | { readStatus: "read"; readAt: ISODateTime }
  | { readStatus: "unread"; readAt?: never }
);

export interface NotificationListParams extends PaginationParams {
  notificationId?: EntityId;
  mode: ActiveMode;
  readStatus?: NotificationReadStatus;
}

export interface MarkAllReadInput extends MutationInput {
  mode: ActiveMode;
}

export interface MarkNotificationReadInput extends MarkAllReadInput {
  notificationId: EntityId;
}

export interface NotificationReadResult extends Versioned {
  mode: ActiveMode;
  unreadCount: number;
}
