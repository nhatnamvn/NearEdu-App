import type { ServiceResponse, EntityId } from "@/types/common";
import type { AppealResult, CreateAppealInput } from "@/types/domain";

export interface AppealService {
  createAppeal(input: CreateAppealInput): ServiceResponse<AppealResult>;
  getAppealDetail(appealId: EntityId): ServiceResponse<AppealResult>;
}
