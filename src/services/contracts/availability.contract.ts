import type { ServiceResponse, EntityId } from "@/types/common";
import type {
  AvailableDateInput,
  AvailableTimeSlot,
  UpdateAvailabilityInput,
  WeeklyAvailability,
} from "@/types/domain";

export interface AvailabilityService {
  listWeekly(tutorId: EntityId): ServiceResponse<WeeklyAvailability>;
  saveWeekly(input: UpdateAvailabilityInput): ServiceResponse<WeeklyAvailability>;
  getAvailableDate(input: AvailableDateInput): ServiceResponse<readonly AvailableTimeSlot[]>;
}
