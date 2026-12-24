import type { EntityId, ISODateTime, Meters, Minutes, MutationInput, PaginatedResult, PaginationParams, TimeInterval, Versioned, Vnd } from "../common";
import type { MeetingLocation } from "./location";
import type { ReputationSummary } from "./reputation";

export type BookingStatus = "pending" | "accepted" | "rejected" | "withdrawn";

interface BookingSelection {
  /** TutorProfile.id, not the account ID. */
  tutorId: EntityId;
  subjectId: EntityId;
  durationMinutes: Minutes;
  meetingPlace: MeetingLocation;
  note?: string;
}

export interface BookingRequest extends BookingSelection, TimeInterval, Versioned {
  readonly id: EntityId;
  /** Account.id obtained from the session. */
  learnerId: EntityId;
  rateSnapshotVnd: Vnd;
  quotedVnd: Vnd;
  status: BookingStatus;
  rejectionReason?: string;
  /** Time of rejection or withdrawal. Legacy records may not supply it. */
  resolvedAt?: ISODateTime;
  createdAt: ISODateTime;
  distanceM?: Meters;
  learnerReputation?: ReputationSummary<"learner">;
  canAccept?: boolean;
  canReject?: boolean;
  canWithdraw?: boolean;
}

export type AcceptanceBlock = "past" | "paused" | "restricted" | "subject" | "conflict" | "invalid";

export interface TeachingRequest extends Omit<BookingRequest, "learnerReputation"> {
  learner: { displayName: string; avatarUrl?: string };
  subjectName: string;
  blockedBy?: AcceptanceBlock;
}

export interface TeachingRequestPage extends PaginatedResult<TeachingRequest> {
  tutorId: EntityId;
  ownerId: EntityId;
  profileVersion: string;
  accepting: boolean;
  restricted: boolean;
  counts: { pending: number; taught: number };
}

export interface BookingListParams extends PaginationParams {
  status?: BookingStatus;
}

export interface CreateBookingInput extends BookingSelection, MutationInput {
  startAt: ISODateTime;
  /** Optimistic price check only. The service calculates and snapshots its own quote. */
  expectedRateVnd?: Vnd;
}

interface BookingAction extends MutationInput {
  bookingId: EntityId;
}

export type AcceptBookingInput = BookingAction;
export type WithdrawBookingInput = BookingAction;
export interface RejectBookingInput extends BookingAction {
  reason: string;
}
