import type { EntityId, ISODateTime, MutationInput, Versioned, Vnd } from "../common";
import type { PublicLocation } from "./location";
import type { UpdateAvailabilityInput } from "./availability";
import type { VerificationPhoto } from "./verification";
import type { Account } from "./account";
import type { TutorSummary } from "./discovery";
import type { ReputationSummary } from "./reputation";

export interface LearnerProfile {
  googleAccess?: "linked" | "only";
  account: Account;
  learnerReputation?: ReputationSummary<"learner">;
}

interface TutorProfileFields {
  school: string;
  major: string;
  bio: string;
  hourlyRateVnd: Vnd;
  subjectIds: readonly EntityId[];
  areaId: EntityId;
  accepting: boolean;
}

export interface TutorProfile extends TutorProfileFields, Versioned {
  readonly id: EntityId;
  userId: Account["id"];
  activatedAt?: ISODateTime;
  teachingArea?: PublicLocation;
  tutorReputation?: ReputationSummary<"tutor">;
}

export type TutorSetupInput = Omit<TutorProfileFields, "areaId"> & MutationInput & {
  expectedUserId: string;
  expectedTutorId: string | null;
  area: PublicLocation;
  slots: UpdateAvailabilityInput["slots"];
  weeklyVersion?: string;
  photo?: VerificationPhoto;
};

export interface SetReceivingInput extends MutationInput {
  tutorId: EntityId;
  expectedVersion: string;
  accepting: boolean;
}

export type UpdateTutorProfileInput = (TutorProfileFields & MutationInput) | TutorSetupInput | SetReceivingInput;

/** Public allowlist: no contacts, documents, reputation or exact address. */
export interface TutorPublicProfile extends Omit<TutorSummary, "distanceM" | "location"> {
  location?: TutorSummary["location"];
  distanceM?: TutorSummary["distanceM"];
  major: string;
  bio: string;
  isSelf: boolean;
  completedSessionCount: number;
  canBook?: boolean;
  /** Restriction of the viewer only. Never exposes the tutor's private score. */
  viewerRestricted?: boolean;
}
