import type { ActiveMode } from "../../shared/navigation/types";
import { bookingQuote } from "../../services/bookingRules";
import type { AcceptanceBlock, AppealType, BookingRequest, LearningSession, Review, ReviewEligibility, SessionSummary, TutorProfile } from "../../types/domain";
import { completedByTutor } from "../data/discovery";
import { ratingFor } from "../data/reviews";
import { available } from "./availability";
import { local, shift } from "../utils/mockClock";
import { ensure, found, get, validPoint } from "./common";
import type { Context, MockState } from "./createMockStore";
import { policy } from "./policy";

export function requireMode(ctx: Context, mode: ActiveMode) {
  ensure(ctx.mode === mode, "FORBIDDEN");
}

export const myTutor = (ctx: Context) => ctx.db.tutors.find(t => t.userId === ctx.userId);
export function ownTutor(ctx: Context) {
  requireMode(ctx, "tutor");
  const tutor = myTutor(ctx);
  ensure(tutor, "FORBIDDEN");
  return tutor;
}

export const learnerScore = (db: MockState, key: string) => found(db.scores.learners.find(r => r.userId === key));
export const tutorScore = (db: MockState, key: string) => found(db.scores.tutors.find(r => r.userId === key));
// Only a non-absent, non-cancelled lesson where the learner completed check-in & check-out can substantiate a public review.
export function publicReviews(db: MockState) {
  const bookings = new Map(db.bookings.map(b => [b.id, b]));
  const lessons = new Map(db.sessions.filter(s => s.state !== "cancelled" && s.state !== "ended_for_absence" && !s.absentMode)
    .map(s => [s.id, bookings.get(s.bookingId)]));
  const seen = new Set<string>();
  return db.reviews.filter(r => {
    const lesson = lessons.get(r.sessionId);
    const learnerDone = db.attendance.some(a =>
      a.sessionId === r.sessionId && a.userId === r.learnerId &&
      a.status === "checked_out" && a.checkedInAt && a.checkedOutAt);
    if (lesson?.status !== "accepted" || lesson.tutorId !== r.tutorId || lesson.learnerId !== r.learnerId ||
      !learnerDone || !Number.isInteger(r.stars) || r.stars < 1 || r.stars > 5 || seen.has(r.sessionId)) return false;
    seen.add(r.sessionId);
    return true;
  });
}

export function profile(db: MockState, t: TutorProfile) {
  return { ...t, teachingArea: db.locations.find(area => area.areaId === t.areaId), tutorReputation: tutorScore(db,t.userId),
    ...ratingFor(t.id, publicReviews(db)), completedSessionCount: completedByTutor(db.sessions, db.bookings).get(t.id) ?? 0 };
}

export function participant(db: MockState, b: BookingRequest, mode: ActiveMode) {
  return mode === "learner" ? b.learnerId : get(db.tutors,b.tutorId).userId;
}

export function related(ctx: Context, b: BookingRequest) {
  return participant(ctx.db,b,ctx.mode) === ctx.userId;
}

// One decision for creation, incoming cards and final acceptance. Use the stored quote.
export function acceptanceBlock(ctx: Context, b: BookingRequest): AcceptanceBlock | undefined {
  const { db } = ctx;
  const t = get(db.tutors, b.tutorId);
  const place = b.meetingPlace;
  if (!t.subjectIds.includes(b.subjectId) || !db.subjects.some(s => s.id === b.subjectId)) return "subject";
  if (!policy.durations.includes(b.durationMinutes) || !Number.isFinite(Date.parse(b.startAt)) ||
      shift(b.startAt, b.durationMinutes) !== b.endAt || !validPoint(place?.point) ||
      typeof place.label !== "string" || !place.label.trim() || !Number.isSafeInteger(b.quotedVnd) ||
      bookingQuote(b.rateSnapshotVnd, b.durationMinutes) !== b.quotedVnd) return "invalid";
  if (!learnerScore(db,b.learnerId).canBook || !tutorScore(db,t.userId).canAccept) return "restricted";
  if (!t.activatedAt || !t.accepting) return "paused";
  if (b.startAt <= ctx.now) return "past";
  if (!available(ctx,t.id,local(b.startAt).date,b.learnerId).some(s =>
    s.startAt <= b.startAt && b.endAt <= s.endAt)) return "conflict";
}

export function bookingView(ctx: Context, b: BookingRequest): BookingRequest {
  ensure(related(ctx,b), "FORBIDDEN");
  const tutor = ctx.mode === "tutor";
  const pending = b.status === "pending";
  const canAccept = tutor && pending && b.learnerId !== ctx.userId && !acceptanceBlock(ctx,b);
  return { ...b, canWithdraw: !tutor && pending, canReject: tutor && pending, canAccept,
    learnerReputation: tutor ? learnerScore(ctx.db,b.learnerId) : undefined };
}

export function lesson(ctx: Context, sessionId: string) {
  const { db } = ctx;
  const s = get(db.sessions, sessionId);
  const b = get(db.bookings,s.bookingId);
  ensure(related(ctx,b), "FORBIDDEN");
  const attendance = db.attendance.filter(a => a.sessionId === s.id);
  const self = found(attendance.find(a => a.userId === ctx.userId));
  const other = found(attendance.find(a => a.userId !== ctx.userId));
  return { s, b, attendance, self, other };
}

export function eligibility(db: MockState, s: LearningSession): ReviewEligibility {
  const r = db.reviews.find(item => item.sessionId === s.id);
  const records = db.attendance.filter(a => a.sessionId === s.id);
  const booking = get(db.bookings,s.bookingId);
  const learnerRecord = records.find(a => a.userId === booking.learnerId);
  const learnerDone = !!learnerRecord && learnerRecord.status === "checked_out" &&
    !!learnerRecord.checkedInAt && !!learnerRecord.checkedOutAt;
  const bothDone = records.length === 2 && records.every(a => a.status === "checked_out" && a.checkedInAt && a.checkedOutAt);
  const eligible = booking.status === "accepted" && booking.learnerId !== participant(db,booking,"tutor") &&
    !s.absentMode && s.state !== "cancelled" && s.state !== "ended_for_absence" &&
    (policy.completeWhenBothCheckedOut ? bothDone && s.state === "completed" : learnerDone);
  return r ? { isReviewed: true, reviewId: r.id, canReview: false } :
    { isReviewed: false, canReview: eligible };
}

export function reviewView(c: Context, r: Review): Review {
  const canAppeal = c.mode === "tutor" && get(c.db.tutors,r.tutorId).userId === c.userId &&
    !c.db.appeals.some(a => a.reviewId === r.id);
  return { ...r, canAppeal };
}

export function sessionView(ctx: Context, sessionId: string): SessionSummary {
  const { s, b, attendance, self, other } = lesson(ctx,sessionId);
  const { db, now, mode } = ctx;
  const participants = (["learner","tutor"] as const).map(role => {
    const a = get(db.accounts, participant(db,b,role));
    const tutor = role === "tutor" ? get(db.tutors,b.tutorId) : undefined;
    return { userId: a.id, mode: role, displayName: a.fullName, avatarUrl: a.avatarUrl, school: tutor?.school,
      verified: tutor && db.verifications.some(v => v.tutorId === tutor.id && v.status === "approved") };
  });
  const cancellation = db.cancellations.find(c => c.sessionId === s.id);
  const checkInOpensAt = shift(b.startAt,-policy.checkWindowMinutes);
  const checkOutOpensAt = b.endAt;
  const checkOutClosesAt = shift(b.endAt,policy.checkOutWindowMinutes);
  const state = s.state === "confirmed" && now >= b.startAt ? "in_progress" : s.state;
  const active = b.status === "accepted" && !s.absentMode && !s.closedAt &&
    (state === "confirmed" || state === "in_progress");
  const freeCancellationUntil = shift(b.startAt,-policy.earlyCancellationMinutes);
  const review = mode === "tutor" && !s.absentMode && s.state !== "cancelled" && s.state !== "ended_for_absence" ?
    publicReviews(db).find(r => r.sessionId === s.id) : undefined;
  const myAppeals = db.appeals.filter(a => a.sessionId === s.id && a.reporterId === ctx.userId &&
    (!a.reporterMode || a.reporterMode === mode))
    .map(({ id, reason, status, decisionReason, submittedAt, reviewId }) =>
      ({ id, reason, status, decisionReason, submittedAt, reviewId }));
  const opens = self.checkedInAt ? checkOutOpensAt : checkInOpensAt;
  // Q3 provisional: 24 hours from opening the missing attendance action.
  const submitDeadlineAt = active && !self.checkedOutAt && now >= opens ? shift(opens,1440) : undefined;
  const reasons: AppealType[] = [self.checkedInAt ? "missed_check_out" : "missed_check_in", "gps_error"];
  const appealReasons = submitDeadlineAt && now < submitDeadlineAt ?
    reasons.filter(reason => !myAppeals.some(a => a.reason === reason)) : [];
  const waitingSince = self.checkedInAt && self.checkedInAt > b.startAt ? self.checkedInAt : b.startAt;
  const { learnerId, tutorId, subjectId, startAt, endAt, durationMinutes, rateSnapshotVnd, quotedVnd, meetingPlace, note } = b;
  return {
    ...s, state, subjectName: get(db.subjects, subjectId).name, participants, attendance, checkInOpensAt, checkOutOpensAt, checkOutClosesAt,
    booking: { learnerId, tutorId, subjectId, startAt, endAt, durationMinutes, rateSnapshotVnd, quotedVnd, meetingPlace, note },
    myStatus: active && self.checkedOutAt ? "completed" : state === "confirmed" ? "upcoming" : state,
    cancellation: cancellation && { ...cancellation, canRespond: !!cancellation.canRespond && !cancellation.response && cancellation.actorMode !== mode &&
      (!cancellation.responderId || cancellation.responderId === ctx.userId) },
    review: review && reviewView(ctx, review),
    reviewEligibility: mode === "learner" ? eligibility(db,s) : undefined,
    serverNow: now, freeCancellationUntil, lateCancellation: now > freeCancellationUntil,
    myAppeals, appealReasons, submitDeadlineAt, canAppeal: appealReasons.length > 0,
    reportAfter: active && self.status === "checked_in" && !other.checkedInAt ?
      shift(waitingSince,policy.absenceWaitMinutes) : undefined,
    canCancel: active && !cancellation && state === "confirmed" && attendance.every(a => !a.checkedInAt),
    canCheckIn: active && !self.checkedInAt && now >= checkInOpensAt,
    canCheckOut: active && self.status === "checked_in" && now >= checkOutOpensAt && now <= checkOutClosesAt,
    canReportAbsence: active && self.status === "checked_in" && !other.checkedInAt &&
      now >= shift(waitingSince,policy.absenceWaitMinutes),
  };
}
