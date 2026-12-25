import type { Services } from "../../services/createServices";
import type { CancellationRequest, CheckInInput, AttendanceRecord } from "../../types/domain";
import { distanceMeters } from "../../services/geography";
import { shift } from "../utils/mockClock";
import { MockError, ensure, get, page, revision, validPoint } from "../store/common";
import { nextId, type Context, type MockStore } from "../store/createMockStore";
import { lesson, participant, related, requireMode, sessionView, learnerScore, tutorScore } from "../store/mockSelectors";
import { policy } from "../store/policy";
import { notify } from "./notifications";
import { tutorSchedule } from "../store/tutorSchedule";
import { checkTutor } from "../store/teachingRequests";

function attend(c: Context, input: CheckInInput, entering: boolean) {
  checkTutor(c,input.sessionId);
  const { b, s, self, other } = lesson(c,input.sessionId);
  const expected = input.expectedParticipant;
  ensure(!expected || (expected.userId === c.userId && expected.mode === c.mode),"FORBIDDEN");
  ensure(b.status === "accepted" && !s.closedAt && !s.absentMode,"INVALID_STATE");
  const version = revision(input,self);
  ensure(s.state === "confirmed" || s.state === "in_progress","INVALID_STATE");
  ensure(entering ? self.status === "not_checked_in" : self.status === "checked_in","INVALID_STATE");
  ensure(entering ? c.now >= shift(b.startAt,-policy.checkWindowMinutes) : c.now >= b.endAt,"TOO_EARLY");
  if (!entering && c.now > shift(b.endAt,policy.checkOutWindowMinutes)) {
    throw new MockError("INVALID_STATE","Đã quá hạn check-out (chỉ mở 10 phút sau khi kết thúc buổi học). Vui lòng gửi kháng cáo nếu cần.");
  }
  ensure(validPoint(input.position) && validPoint(b.meetingPlace?.point));
  ensure(input.accuracyM === undefined || (Number.isFinite(input.accuracyM) && input.accuracyM >= 0));
  const distance = distanceMeters(input.position,b.meetingPlace.point);
  ensure(distance < policy.distanceLimitM,"OUT_OF_RANGE");
  const record: AttendanceRecord = entering ?
    { ...self, version, status: "checked_in", checkedInAt: c.now } :
    { ...self, version, status: "checked_out", checkedOutAt: c.now };
  c.db.attendance[c.db.attendance.indexOf(self)] = record;
  // Session state becomes "completed" only when both checked out so the other participant can still attend independently.
  // Review eligibility & completion screen unlock immediately per viewer when policy.completeWhenBothCheckedOut is false.
  const completed = !entering && other.status === "checked_out";
  c.db.sessions[c.db.sessions.indexOf(s)] = {
    ...s, version: String(Number(s.version)+1), state: completed ? "completed" : "in_progress",
    closedAt: completed ? c.now : undefined,
  };
  return { record, distanceM: Math.round(distance * 1_000_000) / 1_000_000, canCheckIn: false, showCompletion: !entering,
    canCheckOut: sessionView(c,s.id).canCheckOut };
}

export function sessionHandlers({run}: MockStore): Pick<Services,"session" | "attendance"> {
  return {
    session: {
      getMySessions: p => run("session.getMySessions", c => {
        requireMode(c,p.mode);
        if (p.mode === "tutor") return tutorSchedule(c,p);
        const rows = c.db.sessions.filter(s => related(c,get(c.db.bookings,s.bookingId)))
          .map(s => sessionView(c,s.id)).filter(s => {
            const upcoming = s.myStatus === "upcoming" || s.myStatus === "in_progress";
            return !p.group || (p.group === "upcoming") === upcoming;
          });
        return page(rows.sort((a,b) => (p.group === "history" ? -1 : 1) * a.booking.startAt.localeCompare(b.booking.startAt)),p);
      }),
      getSessionDetail: (key,mode) => run("session.getSessionDetail", c => {
        if (mode) requireMode(c,mode);
        checkTutor(c,key);
        return sessionView(c,key);
      }),
      cancelSession: input => run("session.cancelSession", c => {
        if (input.expectedMode !== undefined) requireMode(c, input.expectedMode);
        checkTutor(c, input.sessionId);
        const { s, b, other } = lesson(c,input.sessionId);
        ensure(sessionView(c,s.id).canCancel,"INVALID_STATE");
        const version = revision(input,s);
        const late = c.now > shift(b.startAt,-policy.earlyCancellationMinutes);
        if (input.expectedLate !== undefined && input.expectedLate !== late) {
          throw new MockError("INVALID_STATE","Thời điểm hủy đã thay đổi. Hãy xem lại điều kiện và xác nhận lần nữa.");
        }
        ensure(input.reason === undefined || typeof input.reason === "string");
        ensure(!late || input.reason?.trim());
        const row: CancellationRequest = { id: nextId(c.db,"cancellation"), sessionId: s.id, actorMode: c.mode,
          requestedAt: c.now, late, responderId: late ? other.userId : undefined, version: "1", reason: input.reason?.trim(), canRespond: late };
        c.db.cancellations.push(row);
        c.db.sessions[c.db.sessions.indexOf(s)] = { ...s, version, state: "cancelled", closedAt: c.now };
        const opposite = c.mode === "learner" ? "tutor" : "learner";
        if (!late) notify(c,other.userId,opposite,"Buổi học đã hủy",{ kind: "session", target: { sessionId: s.id } });
        if (late) notify(c,other.userId,opposite,"Đối phương xin thông cảm vì hủy sát giờ",
          { kind: "cancellation", target: { sessionId: s.id, cancellationId: row.id } });
        return sessionView(c,s.id);
      },input),
      respondToCancellation: input => run("session.respondToCancellation", c => {
        if (input.expectedMode !== undefined) requireMode(c, input.expectedMode);
        const row = get(c.db.cancellations,input.cancellationId);
        checkTutor(c, row.sessionId);
        const { b, s } = lesson(c,row.sessionId);
        ensure(row.actorMode !== c.mode,"FORBIDDEN");
        ensure(!row.responderId || row.responderId === c.userId,"FORBIDDEN");
        ensure(s.state === "cancelled" && row.canRespond && !row.response &&
          row.requestedAt > shift(b.startAt,-policy.earlyCancellationMinutes) &&
          !c.db.reputationEvents.some(e => e.sourceType === "cancellation" && e.sourceId === row.id),"INVALID_STATE");
        ensure(input.response === "forgiven" || input.response === "not_forgiven");
        const updated = { ...row, version: revision(input,row), response: input.response, respondedAt: c.now, canRespond: false };
        c.db.cancellations[c.db.cancellations.indexOf(row)] = updated;
        const actor = participant(c.db,b,row.actorMode);
        const score = row.actorMode === "learner" ? learnerScore(c.db,actor) : tutorScore(c.db,actor);
        const previous = score.score;
        score.score = Math.max(0,previous + policy.responseDelta[input.response]);
        c.db.reputationEvents.push({ id: nextId(c.db,"event"), subjectUserId: actor, mode: row.actorMode,
          sourceType: "cancellation", sourceId: row.id, sessionId: s.id, effectiveAt: c.now, month: score.month,
          delta: score.score - previous, status: "applied" });
        if (!score.score) {
          score.status = "restricted";
          if (score.mode === "learner") score.canBook = false;
          else score.canAccept = false;
        }
        notify(c,actor,row.actorMode,input.response === "forgiven" ? "Đối phương đã thông cảm" : "Đối phương không đồng ý thông cảm",
          { kind: "cancellation", target: { cancellationId: row.id, sessionId: row.sessionId } });
        return updated;
      },input),
    },
    attendance: {
      checkIn: input => run("attendance.checkIn", c => attend(c,input,true),input),
      checkOut: input => run("attendance.checkOut", c => attend(c,input,false),input),
    },
  };
}
