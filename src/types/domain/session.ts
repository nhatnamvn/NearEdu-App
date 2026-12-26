import type { EntityId, ISODateTime, MutationInput, PaginationParams, Versioned } from "../common";
import type { ActiveMode } from "@/shared/navigation/types";
import type { BookingRequest } from "./booking";
import type { AttendanceRecord } from "./attendance";
import type { Appeal, AppealType } from "./appeal";
import type { ReviewEligibility } from "./review";

/** Authoritative lifecycle. No device-clock transitions are applied here. */
export type SessionStatus =
  | "confirmed"
  | "in_progress"
  | "completed"
  | "cancelled"
  | "ended_for_absence"
  | "absence_confirmed";

export type SessionDisplayStatus = Exclude<SessionStatus, "confirmed"> | "upcoming";

export interface SessionParticipant {
  userId: EntityId;
  mode: ActiveMode;
  displayName: string;
  avatarUrl?: string;
  school?: string;
  verified?: boolean;
}

export interface LearningSession extends Versioned {
  readonly id: EntityId;
  bookingId: BookingRequest["id"];
  state: SessionStatus;
  closedAt?: ISODateTime;
  absentMode?: ActiveMode;
}

export type CancellationResponse = "forgiven" | "not_forgiven";

export interface CancellationRequest extends Versioned {
  readonly id: EntityId;
  sessionId: EntityId;
  actorMode: ActiveMode;
  late?: boolean;
  responderId?: EntityId;
  reason?: string;
  requestedAt: ISODateTime;
  response?: CancellationResponse;
  respondedAt?: ISODateTime;
  canRespond?: boolean;
}

/** Projection of an accepted booking, not a second editable source of price or time. */
export interface SessionSummary extends LearningSession {
  review?: import("./review").Review;
  subjectName?: string;
  booking: Pick<BookingRequest,
    "learnerId" | "tutorId" | "subjectId" | "startAt" | "endAt" | "durationMinutes"
    | "rateSnapshotVnd" | "quotedVnd" | "meetingPlace" | "note"
  >;
  participants: readonly SessionParticipant[];
  attendance: readonly AttendanceRecord[];
  /** Per-viewer projection, independent of the authoritative state and the other participant. */
  myStatus?: SessionDisplayStatus;
  rejected?: boolean;
  rejectReason?: string;
  cancellation?: CancellationRequest;
  reviewEligibility?: ReviewEligibility;
  canCancel?: boolean;
  calendarSaved?: boolean;
  serverNow?: ISODateTime;
  lateCancellation?: boolean;
  freeCancellationUntil?: ISODateTime;
  reportAfter?: ISODateTime;
  appealReasons?: readonly AppealType[];
  myAppeals?: readonly Pick<Appeal, "id" | "reason" | "status" | "reviewId" | "decisionReason" | "submittedAt">[];
  /** Check-in opens 10 min before start; check-out opens at end and stays open for 10 min. GPS < 200 m. */
  checkInOpensAt?: ISODateTime;
  checkOutOpensAt?: ISODateTime;
  checkOutClosesAt?: ISODateTime;
  canCheckIn?: boolean;
  canCheckOut?: boolean;
  canReportAbsence?: boolean;
  canAppeal?: boolean;
  submitDeadlineAt?: ISODateTime;
  showCompletion?: boolean;
}

export interface SessionListParams extends PaginationParams {
  mode: ActiveMode;
  group?: "upcoming" | "history";
}

export interface CancelSessionInput extends MutationInput {
  expectedMode?: ActiveMode;
  expectedLate?: boolean;
  sessionId: EntityId;
  /** Required for late cancellation according to server time. */
  reason?: string;
}

export interface RespondCancellationInput extends MutationInput {
  expectedMode?: ActiveMode;
  cancellationId: EntityId;
  response: CancellationResponse;
}

export interface AcceptBookingResult {
  booking: BookingRequest & { status: "accepted" };
  session: LearningSession & { state: "confirmed" };
}
