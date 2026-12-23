import type { EntityId, ISODateTime, MutationInput, Versioned } from "../common";
import type { LearningSession } from "./session";
import type { ReviewSummary } from "./review";

export type AppealType =
  | "missed_check_in" | "missed_check_out" | "gps_error"
  | "tutor_absent" | "learner_absent" | "incorrect_review";

export type AppealStatus = "pending" | "approved" | "rejected";

export type EvidenceList<T> =
  | readonly []
  | readonly [T]
  | readonly [T, T]
  | readonly [T, T, T]
  | readonly [T, T, T, T]
  | readonly [T, T, T, T, T];

export interface LocalAppealImage {
  localUri: string;
  source: "camera" | "library";
}

export interface AppealEvidence {
  readonly id: EntityId;
  kind: "image";
  authorizedUri?: string;
  /** Local to the development device. Never sent as an uploaded URL. */
  localUri?: string;
}

type AppealReason =
  | { reason: "incorrect_review"; reviewId: EntityId }
  | { reason: Exclude<AppealType, "incorrect_review">; reviewId?: never };

interface AppealContent {
  sessionId: EntityId;
  description: string;
}

export type AppealDraft = AppealContent & AppealReason & {
  images: EvidenceList<LocalAppealImage>;
};

export type CreateAppealInput = AppealContent & AppealReason & MutationInput & {
  /** Reject a stale form after switching accounts while reading attachments. */
  expectedReviewVersion?: string;
  expectedMode?: import("@/shared/navigation/types").ActiveMode;
  expectedReporterId?: EntityId;
} & (
  | { evidenceIds: EvidenceList<EntityId>; images?: never }
  | { images: EvidenceList<LocalAppealImage>; evidenceIds?: never }
);

export type Appeal = AppealContent & AppealReason & Versioned & {
  readonly id: EntityId;
  reporterId: EntityId;
  reporterMode?: import('@/shared/navigation/types').ActiveMode;
  reportedUserId?: EntityId;
  evidence: EvidenceList<AppealEvidence>;
  status: AppealStatus;
  submittedAt: ISODateTime;
  submitDeadlineAt?: ISODateTime;
  decisionDueAt?: ISODateTime;
  decidedAt?: ISODateTime;
  decisionReason?: string;
};

/** Read-only outcome from the backend. No implied reinstatement or score change. */
export interface AppealResult {
  appeal: Appeal;
  session?: LearningSession;
  reviewSummary?: ReviewSummary;
}
