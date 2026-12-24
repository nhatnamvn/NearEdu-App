import type { EntityId, ISODateTime, MutationInput, Versioned } from "../common";

export type ReviewStars = 1 | 2 | 3 | 4 | 5;

interface ReviewContent {
  sessionId: EntityId;
  stars: ReviewStars;
  comment?: string;
}

export interface Review extends ReviewContent, Versioned {
  readonly id: EntityId;
  learnerId: EntityId;
  tutorId: EntityId;
  createdAt: ISODateTime;
  canAppeal?: boolean;
}

/** Public byline for a review backed by a completed lesson. */
export interface TutorReview extends Review {
  learnerName: string;
  learnerAvatarUrl?: string;
}

export interface ReviewSummary {
  ratingAverage: number | null;
  ratingCount: number;
}

/** The server resolves the learner and tutor from the authenticated session and lesson. */
export type CreateReviewInput = ReviewContent & MutationInput;

export type ReviewEligibility =
  | { isReviewed: true; canReview: false; reviewId?: EntityId }
  | { isReviewed: false; canReview: boolean };

export interface CreateReviewResult {
  review: Review;
  summary: ReviewSummary;
}
