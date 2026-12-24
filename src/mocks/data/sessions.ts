import type { AttendanceRecord, BookingRequest, CancellationRequest, LearningSession, SessionStatus, TutorProfile } from "@/types/domain";
import { byId, id } from "../utils/mockIds";
import { shift } from "../utils/mockClock";

export function makeSessions(bookings: BookingRequest[], states: SessionStatus[], tutors: TutorProfile[]) {
  const attendance: AttendanceRecord[] = [];
  const cancellations: CancellationRequest[] = [];
  const sessions = states.map((state, i): LearningSession => {
    const b = bookings[i];
    const sessionId = id("session", i + 1);
    let closedAt = state === "completed" ? b.endAt : undefined;
    if (state === "cancelled") {
      const j = i - 34;
      const reasons = [undefined, "Mình phải đi khám đột xuất.", "Xe hỏng trên đường đến điểm hẹn.", "Mình bị sốt, xin nghỉ buổi này."];
      const requestedAt = shift(b.startAt, j === 0 ? -360 : -90);
      closedAt = requestedAt;
      cancellations.push({
        id: id("cancellation", j + 1), sessionId, version: "1", actorMode: j === 1 || j === 3 ? "tutor" : "learner",
        requestedAt, reason: reasons[j], response: j === 1 ? "forgiven" : j === 2 ? "not_forgiven" : undefined,
        respondedAt: j === 1 || j === 2 ? shift(requestedAt, 15) : undefined, canRespond: j === 3,
      });
    }
    const absentMode = state === "ended_for_absence" ? "tutor" : state === "absence_confirmed" ? "learner" : undefined;
    if (absentMode) closedAt = shift(b.startAt, 25);
    const people = [b.learnerId, byId(tutors, b.tutorId).userId];
    people.forEach((userId, side) => {
      const present = state === "completed" || (state === "in_progress" && (i === 10 || side === 1))
        || (absentMode === "tutor" && side === 0) || (absentMode === "learner" && side === 1);
      attendance.push({
        sessionId, userId, version: "1",
        status: state === "completed" ? "checked_out" : present ? "checked_in" : "not_checked_in",
        checkedInAt: present ? shift(b.startAt, -4 + side) : undefined,
        checkedOutAt: state === "completed" ? shift(b.endAt, side - 1) : undefined,
      });
    });
    return { id: sessionId, bookingId: b.id, version: "1", state, closedAt, absentMode };
  });
  return { sessions, attendance, cancellations };
}
