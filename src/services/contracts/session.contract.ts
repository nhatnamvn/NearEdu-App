import type { ServiceResponse, EntityId, PaginatedResult } from "@/types/common";
import type {
  CancelSessionInput,
  CancellationRequest,
  RespondCancellationInput,
  SessionListParams,
  SessionSummary,
} from "@/types/domain";

export interface SessionPage extends PaginatedResult<SessionSummary> {
  ownerId?: EntityId;
  upcomingCount?: number;
}

export interface SessionService {
  getMySessions(params: SessionListParams): ServiceResponse<SessionPage>;
  getSessionDetail(sessionId: EntityId, expectedMode?: SessionListParams["mode"]): ServiceResponse<SessionSummary>;
  cancelSession(input: CancelSessionInput): ServiceResponse<SessionSummary>;
  respondToCancellation(input: RespondCancellationInput): ServiceResponse<CancellationRequest>;
  markCalendarSaved?: (sessionId: EntityId) => ServiceResponse<void>;
}
