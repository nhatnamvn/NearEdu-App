import type { ServiceResponse, EntityId, PaginatedResult } from "@/types/common";
import type {
  Coordinates,
  RecommendationRequest,
  TutorPublicProfile,
  TutorRecommendation,
  TutorSearchFilter,
  TutorSearchResult,
} from "@/types/domain";

export interface DiscoveryService {
  searchTutors(filter: TutorSearchFilter): ServiceResponse<TutorSearchResult>;
  getTutorDetail(tutorId: EntityId, center?: Coordinates): ServiceResponse<TutorPublicProfile>;
  getRecommendations(filter: RecommendationRequest): ServiceResponse<PaginatedResult<TutorRecommendation>>;
}
