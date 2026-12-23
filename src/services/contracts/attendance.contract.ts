import type { ServiceResponse } from "@/types/common";
import type { AttendanceResult, CheckInInput, CheckOutInput } from "@/types/domain";

export interface AttendanceService {
  checkIn(input: CheckInInput): ServiceResponse<AttendanceResult>;
  checkOut(input: CheckOutInput): ServiceResponse<AttendanceResult>;
}
