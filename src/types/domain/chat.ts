import type { EntityId, ISODateTime, MutationInput, PaginationParams, TimeInterval, Versioned } from "../common";
import type { ActiveMode } from "@/shared/navigation/types";
import type { ReputationSummary } from "./reputation";

export interface ConversationParticipant {
  userId: EntityId;
  displayName: string;
  avatarUrl?: string;
  tutorId?: EntityId;
  verified?: boolean;
  learnerReputation?: ReputationSummary<"learner">;
}

/** Only supplied for the same pair in the selected teaching/learning direction. */
export interface UpcomingSessionBanner extends TimeInterval {
  locationLabel?: string;
  sessionId: EntityId;
  mode: ActiveMode;
  learnerId: EntityId;
  tutorId: EntityId;
  subjectId: EntityId;
  state: "confirmed";
}

export interface Conversation extends Versioned {
  readonly id: EntityId;
  participants: readonly [ConversationParticipant, ConversationParticipant];
  subjectName?: string;
  lastSenderId?: EntityId;
  lastMessageAt?: ISODateTime;
  lastMessageText?: string;
  unreadCount: number;
  upcomingSession?: UpcomingSessionBanner | null;
}

export interface ConversationListParams extends PaginationParams {
  mode: ActiveMode;
  query?: string;
}

export type MessageStatus = "sending" | "sent" | "read" | "failed";

interface TextContent {
  conversationId: EntityId;
  text: string;
}

export interface Message extends TextContent, Versioned {
  readonly id: EntityId;
  senderId: EntityId;
  sentAt: ISODateTime;
  status?: MessageStatus;
}

/** A public teaching profile or an owned booking, never an arbitrary account. */
export type ChatTarget = { tutorId: EntityId } | { bookingId: EntityId };
export type ChatContext = Pick<Conversation, "participants" | "subjectName" | "upcomingSession">;
export type ChatResolution = { context: ChatContext; matches: Conversation[] };
export type SendMessageInput = MutationInput & { text: string; expectedUserId?: EntityId } &
  ({ conversationId: EntityId; target?: never } | { conversationId?: never; target: ChatTarget });

export interface MarkConversationReadInput extends MutationInput {
  conversationId: EntityId;
  throughMessageId?: EntityId;
}
