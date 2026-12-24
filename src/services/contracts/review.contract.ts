import type { ServiceResponse, EntityId, PaginatedResult, PaginationParams } from "@/types/common";
import type { CreateReviewInput, CreateReviewResult, Review, ReviewEligibility, TutorReview } from "@/types/domain";

export interface ReviewService {
  getReviewEligibility(sessionId: EntityId): ServiceResponse<ReviewEligibility>;
  createReview(input: CreateReviewInput): ServiceResponse<CreateReviewResult>;
  getReview(reviewId: EntityId): ServiceResponse<Review>;
  listTutorReviews(tutorId: EntityId, params?: PaginationParams): ServiceResponse<PaginatedResult<TutorReview>>;
}
