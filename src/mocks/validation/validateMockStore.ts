import type { MockState } from "../store/createMockStore";
import { overlaps } from "../store/availability";
import { shift } from "../utils/mockClock";

// Runtime invariants only. The fixed counts, demo projections and historical availability
// in validateMockData belong to seed validation, and need not survive valid mutations.
export function validateMockStore(db: MockState) {
  const errors: string[] = [];
  let checks = 0;
  const check = (ok: boolean, key: string) => {
    checks++;
    if (!ok) errors.push(key);
  };
  const unique = (keys: string[]) => new Set(keys).size === keys.length;
  for (const rows of [db.accounts,db.reputationEvents,db.tutors,db.subjects,db.sessions,db.bookings,db.reviews,db.appeals,
    db.verifications,db.threads,db.messages,db.notifications,db.cancellations,db.weekly.flatMap(w => w.slots)]) {
    check(unique(rows.map(row => row.id)), "duplicate id " + rows[0]?.id);
  }
  const account = (id: string) => db.accounts.some(a => a.id === id);
  const teacher = (id: string) => db.tutors.find(t => t.id === id)?.userId;
  const booking = (key: string) => db.bookings.find(b => b.id === db.sessions.find(s => s.id === key)?.bookingId);
  check(unique(db.tutors.map(t => t.userId)) && unique(db.reviews.map(r => r.sessionId)) &&
    unique(db.cancellations.map(c => c.sessionId)) && unique(db.attendance.map(a => a.userId + "/" + a.sessionId)),
    "duplicate relationship");
  for (const a of db.accounts) {
    check(db.settings.filter(s => s.userId === a.id).length === 1 &&
      db.scores.learners.filter(s => s.userId === a.id).length === 1,a.id);
  }
  for (const t of db.tutors) {
    check(account(t.userId) && db.scores.tutors.some(s => s.userId === t.userId) &&
      db.locations.some(a => a.areaId === t.areaId) && t.subjectIds.every(key => db.subjects.some(s => s.id === key)) &&
      db.weekly.filter(w => w.tutorId === t.id).length === 1,t.id);
  }
  for (const w of db.weekly) {
    check(!!teacher(w.tutorId) && w.slots.every(a => a.startMinute < a.endMinute && !w.slots.some(b =>
      b !== a && a.weekday === b.weekday && a.startMinute < b.endMinute && b.startMinute < a.endMinute)),w.tutorId);
  }
  for (const b of db.bookings) {
    check(account(b.learnerId) && !!teacher(b.tutorId) && b.learnerId !== teacher(b.tutorId) &&
      db.subjects.some(s => s.id === b.subjectId) && b.startAt < b.endAt && shift(b.startAt,b.durationMinutes) === b.endAt &&
      b.quotedVnd * 60 === b.rateSnapshotVnd * b.durationMinutes &&
      db.sessions.filter(s => s.bookingId === b.id).length === Number(b.status === "accepted"),b.id);
  }
  const active = db.sessions.filter(s => s.state === "confirmed" || s.state === "in_progress");
  for (const s of db.sessions) {
    const b = booking(s.id);
    const records = db.attendance.filter(a => a.sessionId === s.id);
    check(b?.status === "accepted" && records.length === 2 && records.every(a =>
      [b.learnerId,teacher(b.tutorId)].includes(a.userId) && (!a.checkedOutAt || (!!a.checkedInAt && a.checkedInAt <= a.checkedOutAt)) &&
      (s.state !== "completed" || !!a.checkedOutAt) &&
      (!s.absentMode || (s.absentMode === "learner" ? b.learnerId : teacher(b.tutorId)) !== a.userId || !a.checkedInAt)),s.id);
    if (b && active.includes(s)) {
      check(!active.some(other => {
        const row = booking(other.id);
        return row && other !== s && overlaps(b,row) &&
          [b.learnerId,teacher(b.tutorId)].some(key => key === row.learnerId || key === teacher(row.tutorId));
      }),"conflict " + s.id);
    }
  }
  for (const a of db.attendance) check(!!booking(a.sessionId),a.sessionId);
  for (const c of db.cancellations) check(db.sessions.some(s => s.id === c.sessionId && s.state === "cancelled") &&
    !(c.response && c.canRespond),c.id);
  check(unique(db.reputationEvents.map(e => e.sourceType + "/" + e.sourceId)), "duplicate penalty");
  for (const e of db.reputationEvents) {
    if (e.status !== "applied") continue;
    const b = e.sessionId && booking(e.sessionId);
    check(!!b && (e.mode === "learner" ? b.learnerId : teacher(b.tutorId)) === e.subjectUserId &&
      db.cancellations.some(c => c.id === e.sourceId && c.sessionId === e.sessionId &&
        c.actorMode === e.mode && !!c.response && c.respondedAt === e.effectiveAt),e.id);
  }
  for (const r of db.reviews) check(db.sessions.some(s => s.id === r.sessionId && s.state === "completed") &&
    booking(r.sessionId)?.learnerId === r.learnerId && booking(r.sessionId)?.tutorId === r.tutorId &&
    Number.isInteger(r.stars) && r.stars >= 1 && r.stars <= 5,r.id);
  for (const a of db.appeals) {
    const b = booking(a.sessionId);
    check(!!b && [b.learnerId,teacher(b.tutorId)].includes(a.reporterId) && a.evidence.length <= 5 &&
      unique(a.evidence.map(image => image.id)) &&
      (!a.reportedUserId || (a.evidence.length > 0 && a.reportedUserId !== a.reporterId &&
        [b.learnerId,teacher(b.tutorId)].includes(a.reportedUserId))) &&
      (a.reason !== "incorrect_review" || db.reviews.some(r => r.id === a.reviewId && r.sessionId === a.sessionId)),a.id);
  }
  for (const v of db.verifications) check(!!teacher(v.tutorId),v.id);
  for (const t of db.threads) check(account(t.learnerId) && db.tutors.some(p => p.userId === t.teacherId),t.id);
  for (const m of db.messages) check(!!m.text.trim() && db.threads.some(t =>
    t.id === m.conversationId && [t.learnerId,t.teacherId].includes(m.senderId)),m.id);
  for (const n of db.notifications) {
    const key = n.recipientId;
    const member = (id: string) => {
      const b = booking(id);
      return !!b && (n.mode === "learner" ? b.learnerId : teacher(b.tutorId)) === key;
    };
    let target = false;
    switch (n.kind) {
      case "booking": target = db.bookings.some(b => b.id === n.target.bookingId &&
        (n.mode === "learner" ? b.learnerId : teacher(b.tutorId)) === key); break;
      case "session": target = member(n.target.sessionId); break;
      case "review": target = member(n.target.sessionId) && db.reviews.some(r =>
        r.id === n.target.reviewId && r.sessionId === n.target.sessionId); break;
      case "appeal": target = db.appeals.some(a => a.id === n.target.appealId && a.reporterId === key); break;
      case "cancellation": target = member(n.target.sessionId) && db.cancellations.some(c =>
        c.id === n.target.cancellationId && c.sessionId === n.target.sessionId); break;
      case "verification": target = db.verifications.some(v =>
        v.id === n.target.verificationId && teacher(v.tutorId) === key); break;
      case "conversation": target = db.threads.some(t => t.id === n.target.conversationId &&
        [t.learnerId,t.teacherId].includes(key)); break;
    }
    check(account(key) && target,n.id);
  }
  return { valid: !errors.length, errors, checks };
}
