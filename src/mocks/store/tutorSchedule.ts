import type { SessionListParams, SessionSummary } from "../../types/domain";
import type { Context } from "./createMockStore";
import { page } from "./common";
import { sessionView } from "./mockSelectors";
import { activeTutor } from "./teachingRequests";

export function tutorSchedule(c: Context, params: SessionListParams) {
  const tutor = activeTutor(c);
  const accepted = new Set(c.db.bookings.filter(b => b.status === "accepted" &&
    b.tutorId === tutor.id && b.learnerId !== c.userId).map(b => b.id));
  const rows = c.db.sessions.filter(s => accepted.has(s.bookingId)).map(s => sessionView(c,s.id));
  const upcoming = (s: SessionSummary) => s.myStatus === "upcoming" || s.myStatus === "in_progress";
  const ended = (s: SessionSummary) => Date.parse(s.cancellation?.requestedAt ??
    s.attendance.find(a => a.userId === c.userId)?.checkedOutAt ?? s.closedAt ?? s.booking.endAt);
  const priority = (s: SessionSummary) => Number(s.myStatus === "in_progress" || s.canCheckIn || s.canCheckOut);
  const filtered = rows.filter(s => !params.group || upcoming(s) === (params.group === "upcoming"));
  filtered.sort((a,b) => (params.group === "history" ? ended(b)-ended(a) :
    priority(b)-priority(a) || Date.parse(a.booking.startAt)-Date.parse(b.booking.startAt)) || a.id.localeCompare(b.id));
  const result = page(filtered,params);
  return { ...result, ownerId: c.userId, upcomingCount: rows.filter(upcoming).length };
}
