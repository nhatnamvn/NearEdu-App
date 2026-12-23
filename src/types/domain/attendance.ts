import type { EntityId, ISODateTime, Meters, MutationInput, Versioned } from "../common";
import type { Coordinates } from "./location";

export type AttendanceStatus = "not_checked_in" | "checked_in" | "checked_out";

export interface AttendanceRecord extends Versioned {
  sessionId: EntityId;
  userId: EntityId;
  status: AttendanceStatus;
  checkedInAt?: ISODateTime;
  checkedOutAt?: ISODateTime;
}

/** Current GPS fix, never a map pin. The server evaluates the time window and distance. */
interface AttendanceAttempt extends MutationInput {
  sessionId: EntityId;
  position: Coordinates;
  accuracyM?: Meters;
  /** Optimistic guard only. The authenticated session still determines who is marking. */
  expectedParticipant?: { userId: EntityId; mode: import("@/shared/navigation/types").ActiveMode };
}

export type CheckInInput = AttendanceAttempt;
export type CheckOutInput = AttendanceAttempt;

export interface AttendanceResult {
  record: AttendanceRecord;
  distanceM?: Meters;
  /** Optional server hints, independent of the other participant. */
  canCheckIn?: boolean;
  canCheckOut?: boolean;
  showCompletion?: boolean;
}
