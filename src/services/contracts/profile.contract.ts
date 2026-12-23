import type { ServiceResponse } from "@/types/common";
import type {
  Account,
  ChangePasswordInput,
  LearnerProfile,
  ReviewSummary,
  TutorProfile,
  UpdateAccountInput,
  UpdateTutorProfileInput,
} from "@/types/domain";

export type OwnTutorProfile = TutorProfile & ReviewSummary & { completedSessionCount: number };

export interface ProfileService {
  getMyProfile(): ServiceResponse<LearnerProfile>;
  updateAccount(input: UpdateAccountInput): ServiceResponse<Account>;
  /** Role selection also checks membership before switching to Tutor. */
  getTutorProfile(expectedMode?: "tutor"): ServiceResponse<OwnTutorProfile | null>;
  saveTutorProfile(input: UpdateTutorProfileInput): ServiceResponse<TutorProfile>;
  changePassword(input: ChangePasswordInput): ServiceResponse<void>;
}
