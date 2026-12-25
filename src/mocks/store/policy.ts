import { attendanceRadiusM } from "../../services/geography";
import { bookingDurations } from "../../services/bookingRules";

// Provisional Phase 05A scenarios. No client or API contract depends on these choices.
// Q1 Personal checkout ends the viewer's lesson. Both checkouts unlock a review.
// Q2 Cancellation releases the slot immediately. No default response or automatic timeout.
// Q3 Absence requires over 15 minutes after the later of check-in and lesson start.
// Q4 No automated adjudication. Q5 Pending requests do not reserve slots.
// Q6 A new local calendar month starts at five. No cross-month penalty adjudication.
// Q7 Registration starts a session in the selected mode after OTP. Q8 Accepted bookings do not auto-create chats.
export const policy = {
  newMonthScore: 5,
  absenceWaitMinutes: 10,
  checkWindowMinutes: 10,
  checkOutWindowMinutes: 10,
  distanceLimitM: attendanceRadiusM,
  earlyCancellationMinutes: 300,
  responseDelta: { forgiven: -0.5, not_forgiven: -1 },
  durations: bookingDurations,
  completeWhenBothCheckedOut: false,
};
