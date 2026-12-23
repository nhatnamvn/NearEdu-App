import type { EntityId, ISODateTime, MutationInput, Versioned } from "../common";

export type VerificationStatus = "pending" | "approved" | "rejected";

export interface VerificationPhoto {
  kind: "student_card" | "degree";
  source: "camera" | "library";
  localUri: string;
}

export interface VerificationDocument {
  /** Device-only mock attachment, never a public URL. */
  localUri?: string;
  readonly id: EntityId;
  kind?: string;
  authorizedUri?: string;
}

export interface TutorVerification extends Versioned {
  readonly id: EntityId;
  tutorId: EntityId;
  documents: readonly VerificationDocument[];
  status: VerificationStatus;
  submittedAt: ISODateTime;
  rejectionReason?: string;
  decidedAt?: ISODateTime;
}

export interface SubmitVerificationInput extends MutationInput {
  assetIds: readonly EntityId[];
}
