import type { ServiceResponse, PaginatedResult, PaginationParams } from "@/types/common";
import type { Subject } from "@/types/domain";

export interface SubjectService {
  listSubjects(params?: PaginationParams): ServiceResponse<PaginatedResult<Subject>>;
}
