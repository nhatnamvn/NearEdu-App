import type { ServiceResponse } from "@/types/common";
import type { SubmitVerificationInput, TutorVerification } from "@/types/domain";

export interface VerificationService {
  getLatest(): ServiceResponse<TutorVerification | null>;
  submitVerification(input: SubmitVerificationInput): ServiceResponse<TutorVerification>;
}
