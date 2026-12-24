import type { DateOnly, EntityId, Meters, PaginatedResult, PaginationParams, TimeOnly, Vnd, Weekday } from "../common";
import type { Coordinates, PublicLocation } from "./location";
import type { ReviewSummary } from "./review";
import type { Subject } from "./subject";

export type TutorSortOption = "distance" | "rating" | "price_asc" | "price_desc";

export type StudyPeriod = "morning" | "afternoon" | "evening" | "weekend";

export interface TutorSearchFilter extends PaginationParams {
  /** Optional tutor display name. Blank input leaves the result unfiltered. */
  query?: string;
  center: Coordinates;
  /** Mobile presets in meters. Default selection is 5000. */
  radiusM: 2000 | 5000 | 10000;
  subjectIds: readonly EntityId[];
  priceRange?: { minVnd?: Vnd; maxVnd?: Vnd };
  verifiedOnly: boolean;
  timeFilter?: { date?: DateOnly; weekday?: Weekday; from: TimeOnly; to: TimeOnly };
  /** Day parts are alternatives. Weekend narrows the allowed days. */
  periods?: readonly StudyPeriod[];
  sort?: TutorSortOption;
}

/** Shared by map markers and list cards. Only approved tutors are verified. */
export interface TutorSummary extends ReviewSummary {
  tutorId: EntityId;
  displayName: string;
  avatarUrl?: string;
  school: string;
  subjects: readonly Subject[];
  hourlyRateVnd: Vnd;
  location: PublicLocation;
  distanceM: Meters;
  verified: boolean;
}

export type TutorSearchResult = PaginatedResult<TutorSummary>;

export interface TutorRecommendationReason {
  description: string;
  code?: string;
}

export interface RecommendationRequest extends TutorSearchFilter {
  /** Omitted for the existing subject-only scenarios. */
  need?: string;
}

export interface TutorRecommendation {
  /** Public projection and matched subject supplied for a text request. */
  tutor?: TutorSummary;
  subjectId?: EntityId;
  tutorId: TutorSummary["tutorId"];
  reasons: readonly TutorRecommendationReason[];
}
