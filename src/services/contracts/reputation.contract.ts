import type { ActiveMode } from "@/shared/navigation/types";
import type { ServiceResponse } from "@/types/common";
import type { ReputationSummary } from "@/types/domain";

export interface ReputationService {
  getMyReputation<M extends ActiveMode>(mode: M): ServiceResponse<ReputationSummary<M>>;
}
