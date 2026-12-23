import type { LearnerLesson, LearnerSchedulePage, ScheduleTab } from "../../types/domain";
import type { PaginationParams } from "../../types/common";
import type { Context } from "./createMockStore";
import { ensure, found, get, page } from "./common";
import { bookingView, related, requireMode, sessionView } from "./mockSelectors";

function rank(row: LearnerLesson, tab: ScheduleTab) {
  if (tab === "pending") return -Date.parse(row.createdAt);
  if (tab === "upcoming") return Date.parse(row.startAt);
  const session = row.session;
  const completed = session?.myStatus === "completed" ? session.attendance.checkedOutAt : undefined;
  return -Date.parse(completed ?? session?.closedAt ?? row.resolvedAt ?? (session ? row.endAt : row.createdAt));
}

function priority(row: LearnerLesson) {
  const s = row.session;
  return s?.myStatus === "in_progress" || s?.canCheckIn || s?.canCheckOut ? 0 : 1;
}

// Project one record per booking. Use the same personal status and permissions as SessionService.
export function learnerSchedule(c: Context, tab: ScheduleTab, params: PaginationParams): LearnerSchedulePage {
  requireMode(c, "learner");
  const { db, userId } = c;
  const groups: Record<ScheduleTab, LearnerLesson[]> = { pending: [], upcoming: [], history: [] };
  const sessions = new Map(db.sessions.map(s => [s.bookingId, s]));
  for (const b of db.bookings) {
    if (!related(c, b)) continue;
    const tutor = get(db.tutors, b.tutorId);
    const account = get(db.accounts, tutor.userId);
    const row: LearnerLesson = {
      ...bookingView(c, b),
      subjectName: get(db.subjects, b.subjectId).name,
      tutor: { displayName: account.fullName, avatarUrl: account.avatarUrl,
        verified: db.verifications.some(v => v.tutorId === tutor.id && v.status === "approved") },
    };
    const link = sessions.get(b.id);
    if (b.status !== "accepted") {
      ensure(!link, "INVALID_STATE");
      groups[b.status === "pending" ? "pending" : "history"].push(row);
      continue;
    }
    const s = sessionView(c, found(link).id);
    const appeal = db.appeals.filter(a => a.reporterId === userId && a.sessionId === s.id)
      .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt))[0];
    row.session = {
      id: s.id, state: s.state, myStatus: s.myStatus, closedAt: s.closedAt, absentMode: s.absentMode,
      attendance: found(s.attendance.find(a => a.userId === userId)),
      cancelledBy: s.cancellation?.actorMode, canAppeal: s.canAppeal, appealStatus: appeal?.status,
      checkInOpensAt: s.checkInOpensAt, checkOutOpensAt: s.checkOutOpensAt,
      canCheckIn: s.canCheckIn, canCheckOut: s.canCheckOut, reviewEligibility: s.reviewEligibility,
      stars: db.reviews.find(r => r.sessionId === s.id && r.learnerId === userId)?.stars,
    };
    groups[s.myStatus === "upcoming" || s.myStatus === "in_progress" ? "upcoming" : "history"].push(row);
  }
  const rows = groups[tab];
  ensure(Array.isArray(rows));
  rows.sort((a, b) => (tab === "upcoming" ? priority(a) - priority(b) : 0)
    || rank(a, tab) - rank(b, tab) || a.id.localeCompare(b.id));
  return { ...page(rows, params), learnerId: userId,
    counts: { pending: groups.pending.length, upcoming: groups.upcoming.length, history: groups.history.length } };
}
