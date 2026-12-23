import type { ServiceResponse, EntityId, PaginatedResult } from "@/types/common";
import type {
  AcceptBookingInput,
  AcceptBookingResult,
  BookingListParams,
  LearnerSchedulePage,
  ScheduleTab,
  TeachingRequestPage,
  BookingRequest,
  CreateBookingInput,
  RejectBookingInput,
  WithdrawBookingInput,
} from "@/types/domain";

export interface BookingService {
  createBooking(input: CreateBookingInput): ServiceResponse<BookingRequest>;
  getMyBookings(params?: BookingListParams & { schedule?: ScheduleTab }):
    ServiceResponse<PaginatedResult<BookingRequest> | LearnerSchedulePage>;
  getIncomingRequests(params?: BookingListParams): ServiceResponse<TeachingRequestPage>;
  getBookingDetail(bookingId: EntityId): ServiceResponse<BookingRequest>;
  acceptBooking(input: AcceptBookingInput): ServiceResponse<AcceptBookingResult>;
  rejectBooking(input: RejectBookingInput): ServiceResponse<BookingRequest>;
  withdrawBooking(input: WithdrawBookingInput): ServiceResponse<BookingRequest>;
}
