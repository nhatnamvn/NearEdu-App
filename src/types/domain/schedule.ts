import type { PaginatedResult } from "../common";
import type { BookingRequest } from "./booking";
import type { AttendanceRecord } from "./attendance";
import type { AppealStatus } from "./appeal";
import type { ReviewStars } from "./review";
import type { SessionSummary } from "./session";

export type ScheduleTab = "pending" | "upcoming" | "history";
export type ScheduleCounts = Record<ScheduleTab, number>;

export interface LearnerLesson extends BookingRequest {
  tutor: { displayName: string; verified: boolean; avatarUrl?: string };
  subjectName: string;
  session?: Pick<SessionSummary, "id" | "state" | "myStatus" | "closedAt" | "absentMode" |
    "checkInOpensAt" | "checkOutOpensAt" | "checkOutClosesAt" | "serverNow" | "myAppeals" |
    "canCheckIn" | "canCheckOut" | "canAppeal" | "reviewEligibility"> & {
    attendance: AttendanceRecord;
    cancelledBy?: "learner" | "tutor";
    cancellationCanRespond?: boolean;
    cancellationReason?: string;
    stars?: ReviewStars;
    appealStatus?: AppealStatus;
  };
}

export interface LearnerSchedulePage extends PaginatedResult<LearnerLesson> {
  counts: ScheduleCounts;
  learnerId: string;
}
