import type { MockDataset } from "../createMockDataset";
import type { ActiveMode } from "@/shared/navigation/types";
import type { TimeInterval } from "@/types/common";
import type { BookingRequest, LearningSession } from "@/types/domain";
import { distanceM } from "../data/locations";
import { local, mockClock, shift } from "../utils/mockClock";
import { byId } from "../utils/mockIds";

const overlaps = (a: TimeInterval, b: TimeInterval) => a.startAt < b.endAt && b.startAt < a.endAt;
const unique = (values: string[]) => new Set(values).size === values.length;
const validTime = (value: string) => Number.isFinite(Date.parse(value)) && value.endsWith("Z");
const buckets = <T>(rows: T[], field: (row: T) => string, expected: Record<string, number>) =>
  Object.entries(expected).every(([key, count]) => rows.filter(row => field(row) === key).length === count);

export function validateMockData(d: MockDataset) {
  const errors: string[] = [];
  const counts: Record<number, number> = {};
  function check(group: number, pass: boolean, context: string) {
    counts[group] = (counts[group] ?? 0) + 1;
    if (!pass) errors.push(group + ": " + context);
  }
  const clock = mockClock(d.referenceTime);
  const { accounts, tutorProfiles: tutors, weekly, bookings, sessions, reviews, attendance, notifications } = d;
  const ids = (rows: readonly { id: string }[]) => rows.map(r => r.id);
  const users = new Set(ids(accounts));
  const teacher = (b: BookingRequest) => byId(tutors, b.tutorId).userId;
  const order = (s: LearningSession) => byId(bookings, s.bookingId);
  const user = (b: BookingRequest, mode: ActiveMode) => mode === "learner" ? b.learnerId : teacher(b);
  const people = (b: BookingRequest) => [b.learnerId, teacher(b)];
  const record = (s: LearningSession, mode: ActiveMode) =>
    attendance.find(a => a.sessionId === s.id && a.userId === user(order(s), mode));
  const allSlots = weekly.flatMap(w => w.slots);
  const conversations = d.threads.map(t => t.conversation);
  const allIds = [
    accounts, tutors, d.categories, d.subjects, d.verifications, d.verifications.flatMap(v => v.documents),
    bookings, sessions, allSlots, reviews, d.cancellations, d.appeals, d.appeals.flatMap(a => a.evidence),
    d.reputationEvents, conversations, d.messages, notifications, d.scenarios.auth,
  ];
  for (const rows of allIds) check(1, unique(ids(rows)) && ids(rows).every(Boolean), rows[0]?.id ?? "IDs");
  check(1, unique(d.locations.map(a => a.areaId)) && unique(weekly.map(w => w.tutorId)) &&
    unique(d.verifications.map(v => v.tutorId)) && unique(d.settings.map(p => p.userId)) &&
    unique(attendance.map(a => a.sessionId + a.userId)) && unique(d.sessionViews.map(v => v.summary.id + v.userId)) &&
    unique(d.cancellations.map(c => c.sessionId)) && unique(d.summaries.map(t => t.tutorId)) &&
    unique(d.publicProfiles.map(t => t.tutorId)) && unique(d.bookingViews.map(v => v.booking.id + v.userId)) &&
    unique(d.calendars.map(c => c.calendarEventId)) && unique(d.reminders.flatMap(r => [r.checkInReminderId, r.checkOutReminderId]).filter(key => key !== undefined)) &&
    unique(d.scores.learners.map(r => r.userId)) && unique(d.scores.tutors.map(r => r.userId)), "composite keys");

  // Stop cascading lookups after a missing reference, while retaining the first failing group.
  try {
    for (const a of accounts) {
      const l = d.learnerProfiles.find(p => p.account.id === a.id);
      check(2, l?.account === a && l.learnerReputation?.userId === a.id && d.settings.some(p => p.userId === a.id), a.id);
    }
    for (const sub of d.subjects) {
      check(2, d.categories.some(c => c.id === sub.category?.id) && tutors.some(t => t.subjectIds.includes(sub.id)), sub.id);
    }
    check(3, unique(tutors.map(t => t.userId)), "one tutor profile per account");
    for (const t of tutors) {
      check(3, users.has(t.userId) && t.tutorReputation.userId === t.userId, t.id);
      check(2, t.subjectIds.length >= 2 && t.subjectIds.length <= 5 && unique(t.subjectIds) &&
        t.subjectIds.every(key => ids(d.subjects).includes(key)) && d.locations.some(a => a.areaId === t.areaId) &&
        weekly.some(w => w.tutorId === t.id), t.id);
      const rs = reviews.filter(r => r.tutorId === t.id);
      const avg = rs.length ? rs.reduce((n,r) => n + r.stars, 0) / rs.length : null;
      const verification = d.verifications.find(v => v.tutorId === t.id);
      const profile = d.publicProfiles.find(p => p.tutorId === t.id);
      const summary = d.summaries.find(p => p.tutorId === t.id);
      check(24, !!profile && profile.canBook === (t.accepting && t.userId !== d.demoAccount.id &&
        t.tutorReputation.canAccept) && !!summary === profile.canBook, t.id);
      check(16, t.ratingAverage === avg && t.ratingCount === rs.length, t.id);
      for (const p of [profile, summary]) {
        if (!p) continue;
        check(16, p.ratingAverage === avg && p.ratingCount === rs.length, p.tutorId);
        check(17, p.verified === (verification?.status === "approved"), p.tutorId);
        check(2, p.displayName === byId(accounts,t.userId).fullName && p.location?.areaId === t.areaId &&
          p.hourlyRateVnd === t.hourlyRateVnd && p.subjects.map(s => s.id).join() === t.subjectIds.join() &&
          Math.abs(distanceM(d.currentLocation.point, p.location.approximatePoint) - (p.distanceM ?? NaN)) < 0.01, t.id);
        check(22, !/"(email|phone|address|documents|authorizedUri|userId|point|meetingPlace|tutorReputation|learnerReputation|password|accessToken)":/.test(JSON.stringify(p)), t.id);
      }
    }
    for (const v of d.verifications) {
      check(17, ids(tutors).includes(v.tutorId) && v.submittedAt <= clock.now &&
        (v.status === "pending" ? !v.decidedAt && byId(tutors,v.tutorId).accepting
          : !!v.decidedAt && v.decidedAt > v.submittedAt && v.decidedAt <= clock.now) &&
        (v.status !== "rejected" || !!v.rejectionReason), v.id);
    }
    for (const w of weekly) {
      check(6, w.slots.length >= 5 && w.slots.length <= 7 && w.slots.every(a =>
        a.startMinute >= 420 && a.endMinute <= 1290 && a.startMinute < a.endMinute &&
        !w.slots.some(b => b !== a && a.weekday === b.weekday && a.startMinute < b.endMinute && b.startMinute < a.endMinute)
      ), w.tutorId);
    }
    for (const b of bookings) {
      check(2, users.has(b.learnerId) && ids(tutors).includes(b.tutorId) &&
        d.meetingPlaces.some(p => p.label === b.meetingPlace.label && distanceM(p.point,b.meetingPlace.point) < 1), b.id);
      check(4, b.learnerId !== teacher(b), b.id);
      check(5, byId(tutors,b.tutorId).subjectIds.includes(b.subjectId), b.id);
      const time = local(b.startAt);
      const slots = weekly.find(w => w.tutorId === b.tutorId)?.slots ?? [];
      check(8, validTime(b.startAt) && validTime(b.endAt) && b.createdAt < b.startAt && b.createdAt <= clock.now &&
        [60,90,120,150].includes(b.durationMinutes) && shift(b.startAt,b.durationMinutes) === b.endAt &&
        slots.some(s => s.weekday === time.weekday && s.startMinute <= time.minute &&
          time.minute + b.durationMinutes <= s.endMinute), b.id);
      check(9, Number.isInteger(b.quotedVnd) && b.rateSnapshotVnd > 0 &&
        b.quotedVnd * 60 === b.rateSnapshotVnd * b.durationMinutes, b.id);
      const accepted = b.status === "accepted";
      check(accepted ? 10 : 11, sessions.filter(s => s.bookingId === b.id).length === Number(accepted), b.id);
      check(24, b.status !== "rejected" || !!b.rejectionReason, b.id);
      for (const mode of ["learner", "tutor"] as const) {
        const view = d.bookingViews.find(v => v.booking.id === b.id && v.mode === mode);
        const pending = b.status === "pending";
        const actions = view?.booking;
        check(21, view?.userId === user(b,mode) && actions?.status === b.status &&
          actions.learnerId === b.learnerId && actions.tutorId === b.tutorId &&
          (view.mode === "learner" || view.booking.learnerReputation?.userId === b.learnerId), b.id + mode);
        check(24, !!actions && actions.canWithdraw === (mode === "learner" && pending) &&
          actions.canAccept === (mode === "tutor" && pending && byId(tutors,b.tutorId).accepting) &&
          actions.canReject === (mode === "tutor" && pending), b.id + mode);
      }
      if (b.status === "pending") check(25, b.startAt > clock.now, b.id);
    }

    const active = sessions.filter(s => ["confirmed","in_progress"].includes(s.state)).map(order);
    for (const b of active) {
      check(7, !active.some(other => other !== b && overlaps(b,other) &&
        people(other).some(person => people(b).includes(person))), b.id);
    }
    const free = d.scenarios.availableDate;
    check(7, free.slots.every(slot => slot.startAt < slot.endAt && !active.some(b =>
      people(b).includes(byId(tutors, free.tutorId).userId) && overlaps(slot,b))), "available interval");
    for (const s of sessions) {
      const b = order(s);
      const live = s.state === "in_progress";
      check(25, s.state === "confirmed" ? clock.now < b.startAt :
        live ? b.startAt <= clock.now && clock.now < b.endAt :
        !!s.closedAt && s.closedAt <= clock.now && (s.state !== "completed" || b.endAt <= clock.now), s.id);
      for (const mode of ["learner","tutor"] as const) {
        const a = record(s,mode);
        check(12, !!a && (s.absentMode !== mode || !a.checkedInAt) &&
          (s.state !== "completed" || !!a.checkedOutAt), s.id + mode);
        if (!a) continue;
        check(13, (!a.checkedOutAt || (!!a.checkedInAt && a.checkedInAt < a.checkedOutAt && a.checkedOutAt <= clock.now &&
          a.checkedOutAt >= shift(b.endAt,-10))) && (!a.checkedInAt || (a.checkedInAt <= clock.now &&
          a.checkedInAt >= shift(b.startAt,-10))) &&
          a.status === (a.checkedOutAt ? "checked_out" : a.checkedInAt ? "checked_in" : "not_checked_in"), s.id);
        const view = d.sessionViews.find(v => v.summary.id === s.id && v.mode === mode);
        const summary = view?.summary;
        check(21, view?.userId === user(b,mode) && summary?.state === s.state && summary.bookingId === b.id &&
          summary.participants.every(p => p.userId === user(b,p.mode)) && summary.attendance.includes(a), s.id);
        const review = reviews.find(r => r.sessionId === s.id);
        const eligibility = summary?.reviewEligibility;
        check(24, !!summary && summary.canCancel === (s.state === "confirmed") &&
          (!summary.canCheckIn || (live && !a.checkedInAt)) &&
          (!summary.canCheckOut || (live && !!a.checkedInAt && !a.checkedOutAt && clock.now >= shift(b.endAt,-10))) &&
          (mode === "tutor" ? !eligibility : eligibility?.isReviewed === !!review &&
            eligibility.canReview === (!review && s.state === "completed")), s.id + mode);
      }
    }
    check(14, unique(reviews.map(r => r.sessionId)), "duplicate review");
    for (const r of reviews) {
      const s = byId(sessions,r.sessionId);
      const b = order(s);
      check(15, s.state === "completed" && b.learnerId === r.learnerId && b.tutorId === r.tutorId &&
        Number.isInteger(r.stars) && r.stars >= 1 && r.stars <= 5 && r.createdAt > b.endAt && r.createdAt <= clock.now, r.id);
    }

    for (const a of d.appeals) {
      const s = byId(sessions, a.sessionId);
      const b = order(s);
      check(18, people(b).includes(a.reporterId) && !!a.description && a.evidence.length > 0 &&
        a.evidence.length <= 5 && a.submittedAt <= clock.now && a.submittedAt >= b.startAt &&
        (a.status === "pending" ? !a.decidedAt : !!a.decisionReason && !!a.decidedAt &&
          a.decidedAt > a.submittedAt && a.decidedAt <= clock.now) &&
        (a.reason !== "tutor_absent" || (s.absentMode === "tutor" && a.reporterId === b.learnerId)) &&
        (a.reason !== "learner_absent" || (s.absentMode === "learner" && a.reporterId === teacher(b))) &&
        (a.reason !== "incorrect_review" || (teacher(b) === a.reporterId &&
          reviews.some(r => r.id === a.reviewId && r.sessionId === s.id && r.createdAt <= a.submittedAt))), a.id);
    }
    for (const m of d.messages) {
      check(19, conversations.some(c => c.id === m.conversationId && c.participants.some(p => p.userId === m.senderId)) &&
        !!m.text.trim() && m.sentAt <= clock.now, m.id);
    }
    for (const {viewerId, mode, conversation: c} of d.threads) {
      const lines = d.messages.filter(m => m.conversationId === c.id);
      const last = lines[lines.length - 1];
      const [learner, tutor] = c.participants;
      check(19, !!last && c.lastMessageAt === last.sentAt && c.lastMessageText === last.text &&
        lines.every((m,i) => !i || m.sentAt > lines[i - 1].sentAt) &&
        c.unreadCount === lines.filter(m => m.senderId !== viewerId && m.status === "sent").length, c.id);
      const banner = c.upcomingSession;
      check(21, viewerId === (mode === "learner" ? learner : tutor).userId && users.has(learner.userId) &&
        tutors.some(t => t.userId === tutor.userId) && learner.userId !== tutor.userId &&
        (!banner || sessions.some(s => {
          const b = order(s);
          return s.id === banner.sessionId && s.state === "confirmed" && mode === banner.mode &&
            b.learnerId === learner.userId && teacher(b) === tutor.userId && b.tutorId === banner.tutorId &&
            b.learnerId === banner.learnerId && b.subjectId === banner.subjectId &&
            b.startAt === banner.startAt && b.endAt === banner.endAt;
        })), c.id);
    }

    for (const n of notifications) {
      const to = n.recipientId;
      const participant = (sessionId: string) => sessions.some(s => s.id === sessionId && user(order(s),n.mode) === to);
      let linked = false;
      switch (n.kind) {
        case "booking":
          linked = bookings.some(b => b.id === n.target.bookingId && user(b,n.mode) === to &&
            b.status === (n.mode === "learner" ? "rejected" : "pending"));
          break;
        case "session":
          linked = participant(n.target.sessionId) && sessions.some(s => s.id === n.target.sessionId &&
            (s.state === "confirmed" || s.state === "cancelled"));
          break;
        case "cancellation":
          linked = participant(n.target.sessionId) && d.cancellations.some(c =>
            c.id === n.target.cancellationId && c.sessionId === n.target.sessionId &&
            (n.mode === c.actorMode ? c.respondedAt : c.requestedAt) === n.createdAt &&
            !!n.actions?.includes("forgiven") === c.canRespond && !!n.actions?.includes("not_forgiven") === c.canRespond);
          break;
        case "review":
          linked = participant(n.target.sessionId) && n.mode === "tutor" &&
            reviews.some(r => r.id === n.target.reviewId && r.sessionId === n.target.sessionId);
          break;
        case "appeal":
          linked = d.appeals.some(a => a.id === n.target.appealId && a.reporterId === to &&
            a.decidedAt === n.createdAt && participant(a.sessionId));
          break;
        case "verification":
          linked = n.mode === "tutor" && d.verifications.some(v => v.id === n.target.verificationId &&
            v.decidedAt === n.createdAt && byId(tutors,v.tutorId).userId === to);
          break;
        case "conversation":
          linked = conversations.some(c => c.id === n.target.conversationId && c.participants.some(p => p.userId === to));
          break;
      }
      check(20, linked && users.has(to) && n.createdAt <= clock.now &&
        (n.readStatus === "unread" || (n.readAt >= n.createdAt && n.readAt <= clock.now)), n.id);
    }

    for (const c of d.cancellations) {
      const s = byId(sessions,c.sessionId);
      const early = c.requestedAt <= shift(order(s).startAt,-300);
      check(24, s.state === "cancelled" && s.closedAt === c.requestedAt && (early || !!c.reason) &&
        c.canRespond === (!early && !c.response) && (c.response ? !!c.respondedAt &&
          c.respondedAt >= c.requestedAt && c.respondedAt <= clock.now : !c.respondedAt) &&
        d.sessionViews.filter(v => v.summary.id === s.id).every(v =>
          v.summary.cancellation?.canRespond === (c.canRespond && c.actorMode !== v.mode)), c.id);
    }
    for (const e of d.reputationEvents) {
      const c = d.cancellations.find(row => row.id === e.sourceId);
      const s = byId(sessions, c?.sessionId ?? e.sourceId);
      check(2, user(order(s),e.mode) === e.subjectUserId && e.month === local(e.effectiveAt).date.slice(0,7) &&
        (c ? c.actorMode === e.mode && c.respondedAt === e.effectiveAt && e.delta === (c.response === "forgiven" ? -0.5 : -1)
          : s.state === "absence_confirmed" && s.absentMode === e.mode && e.delta === -1), e.id);
    }
    for (const r of [...d.scores.learners, ...d.scores.tutors]) {
      check(24, users.has(r.userId) && r.score >= 0 && r.score <= 5 && r.month === clock.today.date.slice(0,7) &&
        (r.score === 0) === (r.status === "restricted") && (r.mode === "learner" ? r.canBook : r.canAccept) === (r.score > 0),
        r.userId + r.mode);
    }
    for (const link of [...d.calendars,...d.reminders]) {
      const s = byId(sessions,link.sessionId);
      check(2, s.state === "confirmed" && people(order(s)).includes(link.userId) &&
        (!("checkInReminderId" in link) || d.settings.some(p => p.userId === link.userId && p.reminders.remindersEnabled)),
        link.sessionId);
    }
    const discovery = d.scenarios.discovery;
    for (const plan of discovery.recommendations) {
      check(23, plan.matches.length >= 2 && plan.matches.length <= 4 && unique(plan.matches.map(m => m.tutorId)), plan.goal);
      for (const m of plan.matches) {
        const t = d.summaries.find(row => row.tutorId === m.tutorId);
        const slots = weekly.find(w => w.tutorId === m.tutorId)?.slots;
        check(2, !!t && t.subjects.some(sub => sub.id === plan.subjectId) &&
          (plan.subjectId !== "subject-016" || [2,4].every(day => slots?.some(slot =>
            slot.weekday === day && slot.startMinute <= 1080 && slot.endMinute >= 1260))) &&
          (plan.subjectId !== "subject-009" || t.hourlyRateVnd < 150000) &&
          (plan.subjectId !== "subject-026" || distanceM(discovery.dorm,t.location.approximatePoint) <= 2000), m.tutorId);
      }
    }
    for (const test of discovery.radiusCases) {
      const t = d.summaries.find(row => row.tutorId === test.tutorId);
      check(2, !!t && Math.abs(distanceM(test.center,t.location.approximatePoint) - test.distanceM) < 0.01,
        "radius " + test.tutorId);
    }
    const cases = d.scenarios.attendance;
    const lesson = order(byId(sessions,cases.sessionId));
    for (const test of [...cases.timeCases, ...cases.snapshots]) {
      check(12, test.attendance.every((a,i) => a.sessionId === cases.sessionId && a.userId === people(lesson)[i] &&
        (!a.checkedInAt || a.checkedInAt <= test.now) &&
        (!a.checkedOutAt || (!!a.checkedInAt && a.checkedOutAt > a.checkedInAt && a.checkedOutAt <= test.now))),
        "attendance scenario " + test.now);
    }
    check(25, cases.timeCases.every((test,i) => test.now === shift(i < 2 ? lesson.startAt : lesson.endAt,-11 + i % 2)) &&
      cases.distances.every(test => distanceM(lesson.meetingPlace.point,test.position) === test.meters &&
        test.inside === (distanceM(lesson.meetingPlace.point,test.position) < 200)), "attendance boundaries");

    check(23, accounts.length === 40 && d.learnerProfiles.length === 40 && tutors.length === 24 &&
      d.settings.length === 40 && d.scores.learners.length === 40 && d.scores.tutors.length === 24 &&
      d.verifications.length === 22 && buckets(d.verifications,v => v.status,{approved:14,pending:5,rejected:3}),
      "profiles and verifications");
    check(23, d.categories.length === 5 && d.subjects.length === 30 && d.locations.length === 23 && d.meetingPlaces.length === 9 &&
      discovery.recommendations.length === 4 && weekly.length === 24 && allSlots.length >= 120 && allSlots.length <= 168,
      "subjects, locations, availability");
    check(23, bookings.length === 60 && d.bookingViews.length === 120 && buckets(bookings,b => b.status,{pending:10,accepted:40,rejected:6,withdrawn:4}) &&
      sessions.length === 40 && buckets(sessions,s => s.state,{confirmed:clock.teachingHours ? 10 : 12,
        in_progress:clock.teachingHours ? 2 : 0,completed:22,cancelled:4,ended_for_absence:1,absence_confirmed:1}) &&
      d.cancellations.length === 4 && attendance.length === 80 && d.sessionViews.length === 80, "bookings and sessions");
    check(23, reviews.length === 18 && d.appeals.length === 8 && buckets(d.appeals,a => a.reason,
      {tutor_absent:1,learner_absent:1,gps_error:2,missed_check_in:1,missed_check_out:1,incorrect_review:2}) &&
      conversations.length === 15 && d.messages.length >= 120 && d.messages.length <= 180 && notifications.length === 50,
      "reviews, appeals and communication");
    for (const mode of ["learner","tutor"] as const) {
      const mine = bookings.filter(b => user(b,mode) === d.demoAccount.id);
      const count = (state: string) => sessions.filter(s => mine.includes(order(s)) && s.state === state).length;
      check(23, mine.filter(b => b.status === "pending").length >= 2 && count("confirmed") >= 2 &&
        count("completed") >= (mode === "learner" ? 3 : 4) && count("cancelled") >= 1 &&
        (mode === "tutor" || (mine.some(b => b.status === "withdrawn") && mine.some(b => b.status === "rejected"))) &&
        d.threads.filter(t => t.viewerId === d.demoAccount.id && t.mode === mode).length >= (mode === "learner" ? 4 : 3),
        "demo " + mode);
    }
  } catch (error) {
    errors.push(String(error));
  }
  return { valid: errors.length === 0, errors, counts, checks: Object.values(counts).reduce((a,b) => a + b, 0) };
}
