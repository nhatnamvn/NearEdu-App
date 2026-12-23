import type { AttendanceRecord, BookingRequest, LearningSession, TutorProfile } from "@/types/domain";
import { byId } from "../utils/mockIds";
import { shift } from "../utils/mockClock";
import { north } from "../data/locations";

// Alternate snapshots of a future lesson. Never merged into the main records.
export function attendanceScenarios(s: LearningSession, bookings: BookingRequest[], tutors: TutorProfile[]) {
  const b = byId(bookings, s.bookingId);
  const tutor = byId(tutors, b.tutorId);
  const checkIn = shift(b.startAt, -5);
  const checkOut = shift(b.endAt, -8);
  const live: LearningSession = { ...s, state: "in_progress" };
  const pair = (learner: AttendanceRecord["status"], teacher: AttendanceRecord["status"]) =>
    [learner, teacher].map((status, i): AttendanceRecord => ({
      sessionId: s.id, userId: i ? tutor.userId : b.learnerId, version: "1", status,
      checkedInAt: status === "not_checked_in" ? undefined : checkIn,
      checkedOutAt: status === "checked_out" ? checkOut : undefined,
    }));
  return {
    sessionId: s.id,
    timeCases: [
      { action: "checkIn", now: shift(b.startAt, -11), attendance: pair("not_checked_in", "not_checked_in") },
      { action: "checkIn", now: shift(b.startAt, -10), attendance: pair("not_checked_in", "not_checked_in") },
      { action: "checkOut", now: shift(b.endAt, -11), attendance: pair("checked_in", "checked_in") },
      { action: "checkOut", now: shift(b.endAt, -10), attendance: pair("checked_in", "checked_in") },
    ],
    snapshots: [
      { now: b.startAt, session: live, attendance: pair("checked_in", "not_checked_in") },
      { now: b.startAt, session: live, attendance: pair("not_checked_in", "checked_in") },
      { now: b.startAt, session: live, attendance: pair("checked_in", "checked_in") },
      { now: checkOut, session: live, attendance: pair("checked_out", "checked_in") },
    ],
    distances: [199.99, 200, 200.01].map(meters => ({
      meters, position: north(b.meetingPlace.point, meters), inside: meters < 200,
    })),
    denied: { location: "denied" },
  };
}
