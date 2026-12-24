import { bookingQuote } from "../../services/bookingRules";
import type { Services } from "../../services/createServices";
import type { BookingRequest, LearningSession } from "../../types/domain";
import { distanceM } from "../data/locations";
import { shift } from "../utils/mockClock";
import { ensure, found, get, page, revision, validPoint } from "../store/common";
import { nextId, type Context, type MockStore } from "../store/createMockStore";
import { acceptanceBlock, bookingView, participant, related, requireMode } from "../store/mockSelectors";
import { activeTutor, incomingRequests } from "../store/teachingRequests";
import { learnerSchedule } from "../store/learnerSchedule";
import { notify } from "./notifications";

export function checkSlot(c: Context, b: BookingRequest) {
  const t = get(c.db.tutors,b.tutorId);
  ensure(b.learnerId !== t.userId,"FORBIDDEN");
  get(c.db.accounts, t.userId);
  get(c.db.accounts, b.learnerId);
  const block = acceptanceBlock(c, b);
  ensure(!block, block === "conflict" ? "SLOT_CONFLICT" : block === "restricted" ? "REPUTATION_BLOCKED" :
    block === "past" || block === "paused" ? "INVALID_STATE" : "VALIDATION_ERROR");
}

function pending(c: Context, key: string) {
  const b = get(c.db.bookings,key);
  ensure(related(c,b),"FORBIDDEN");
  if (c.mode === "tutor") {
    ensure(activeTutor(c).id === b.tutorId && b.learnerId !== c.userId, "FORBIDDEN");
  }
  ensure(b.status === "pending" && !c.db.sessions.some(s => s.bookingId === key), "INVALID_STATE");
  return b;
}

export function bookingHandlers({run}: MockStore): Services["booking"] {
  return {
    createBooking: input => run("booking.createBooking", c => {
      requireMode(c,"learner");
      const { tutorId, subjectId, durationMinutes, meetingPlace, note } = input;
      const t = get(c.db.tutors,tutorId);
      ensure(typeof meetingPlace?.label === "string" && meetingPlace.label.trim() && validPoint(meetingPlace.point));
      ensure((note === undefined || typeof note === "string") &&
        (meetingPlace.directionsNote === undefined || typeof meetingPlace.directionsNote === "string"));
      ensure(typeof input.startAt === "string" && /^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d(:00(\.0+)?)?(Z|[+-]\d\d:\d\d)$/.test(input.startAt) &&
        Number.isFinite(Date.parse(input.startAt)));
      const date = input.startAt.slice(0,10);
      ensure(new Date(date + "T00:00:00Z").toISOString().slice(0,10) === date);
      const startAt = new Date(input.startAt).toISOString();
      const quotedVnd = bookingQuote(t.hourlyRateVnd, durationMinutes);
      ensure(quotedVnd !== undefined);
      const { latitude, longitude } = meetingPlace.point;
      const area = found(c.db.locations.find(a => a.areaId === t.areaId));
      const b: BookingRequest = {
        id: nextId(c.db,"booking"), learnerId: c.userId, tutorId, subjectId, durationMinutes,
        meetingPlace: { label: meetingPlace.label.trim(), point: { latitude, longitude },
          directionsNote: meetingPlace.directionsNote?.trim() || undefined },
        note: note?.trim() || undefined,
        startAt, endAt: shift(startAt,durationMinutes), version: revision(input), status: "pending", createdAt: c.now,
        rateSnapshotVnd: t.hourlyRateVnd, quotedVnd,
        distanceM: distanceM(area.approximatePoint,meetingPlace.point),
      };
      checkSlot(c,b);
      ensure(!c.db.bookings.some(other => other.status === "pending" && other.learnerId === c.userId &&
        other.tutorId === tutorId && other.startAt === startAt && other.endAt === b.endAt),"DUPLICATE_BOOKING");
      ensure(input.expectedRateVnd === undefined || input.expectedRateVnd === t.hourlyRateVnd, "PRICE_CHANGED");
      c.db.bookings.unshift(b);
      notify(c,t.userId,"tutor","Có yêu cầu dạy mới",{ kind: "booking", target: { bookingId: b.id } });
      return bookingView(c,b);
    },input),
    getMyBookings: p => run("booking.getMyBookings", c => {
      requireMode(c,"learner");
      if (p?.schedule) {
        ensure(!p.status);
        return learnerSchedule(c, p.schedule, p);
      }
      return page(c.db.bookings.filter(b => related(c,b) && (!p?.status || p.status === b.status))
        .map(b => bookingView(c,b)),p);
    }),
    getIncomingRequests: p => run("booking.getIncomingRequests", c => incomingRequests(c, p)),
    getBookingDetail: key => run("booking.getBookingDetail", c => bookingView(c,get(c.db.bookings,key))),
    withdrawBooking: input => run("booking.withdrawBooking", c => {
      requireMode(c,"learner");
      const b = pending(c,input.bookingId);
      const updated = { ...b, version: revision(input,b), resolvedAt: c.now, status: "withdrawn" as const };
      c.db.bookings[c.db.bookings.indexOf(b)] = updated;
      notify(c,participant(c.db,b,"tutor"),"tutor","Học viên đã rút yêu cầu",{ kind: "booking", target: { bookingId: b.id } });
      return bookingView(c,updated);
    },input),
    rejectBooking: input => run("booking.rejectBooking", c => {
      requireMode(c,"tutor");
      const b = pending(c,input.bookingId);
      ensure(typeof input.reason === "string" && input.reason.trim());
      const updated = { ...b, version: revision(input,b), resolvedAt: c.now, status: "rejected" as const, rejectionReason: input.reason.trim() };
      c.db.bookings[c.db.bookings.indexOf(b)] = updated;
      notify(c,b.learnerId,"learner","Yêu cầu đặt lịch bị từ chối",{ kind: "booking", target: { bookingId: b.id } });
      return bookingView(c,updated);
    },input),
    acceptBooking: input => run("booking.acceptBooking", c => {
      requireMode(c,"tutor");
      const b = pending(c,input.bookingId);
      const booking = { ...b, version: revision(input,b), status: "accepted" as const };
      checkSlot(c,b);
      const session: LearningSession & { state: "confirmed" } = {
        id: nextId(c.db,"session"), version: "1", bookingId: b.id, state: "confirmed",
      };
      c.db.bookings[c.db.bookings.indexOf(b)] = booking;
      c.db.sessions.unshift(session);
      for (const userId of [b.learnerId,c.userId]) {
        c.db.attendance.push({ sessionId: session.id, userId, status: "not_checked_in", version: "1" });
      }
      notify(c,b.learnerId,"learner","Gia sư đã nhận lịch",{ kind: "session", target: { sessionId: session.id } });
      return { booking, session };
    },input),
  };
}
