import { completedByTutor } from "../data/discovery";
import type { BookingListParams, TeachingRequestPage } from "../../types/domain";
import type { Context } from "./createMockStore";
import { ensure, get, page } from "./common";
import { acceptanceBlock, ownTutor, tutorScore } from "./mockSelectors";

export function activeTutor(c: Context) {
  const tutor = ownTutor(c);
  get(c.db.accounts, c.userId);
  ensure(tutor.activatedAt, "INVALID_STATE");
  return tutor;
}

export function checkTutor(c: Context, sessionId: string) {
  if (c.mode !== "tutor") return;
  const tutor = activeTutor(c);
  const booking = get(c.db.bookings,get(c.db.sessions,sessionId).bookingId);
  ensure(booking.tutorId === tutor.id && booking.learnerId !== c.userId,"FORBIDDEN");
  ensure(booking.status === "accepted","INVALID_STATE");
}

export function incomingRequests(c: Context, params: BookingListParams = {}): TeachingRequestPage {
  const tutor = activeTutor(c);
  const mine = c.db.bookings.filter(b => b.tutorId === tutor.id && b.learnerId !== c.userId);
  const counts = {
    pending: mine.filter(b => b.status === "pending").length,
    taught: completedByTutor(c.db.sessions, mine).get(tutor.id) ?? 0,
  };
  const rows = mine.filter(b => b.status === (params.status ?? "pending"))
    .sort((a,b) => b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id));
  const { items, nextCursor } = page(rows, params);
  return {
    tutorId: tutor.id, ownerId: tutor.userId, profileVersion: tutor.version, accepting: tutor.accepting,
    restricted: !tutorScore(c.db,tutor.userId).canAccept, counts, nextCursor,
    items: items.map(({ learnerReputation: _private, ...b }) => {
      const account = get(c.db.accounts, b.learnerId);
      const pending = b.status === "pending" && !c.db.sessions.some(s => s.bookingId === b.id);
      const blockedBy = pending ? acceptanceBlock(c,b) : undefined;
      return {
        ...b, learner: { displayName: account.fullName, avatarUrl: account.avatarUrl },
        subjectName: get(c.db.subjects,b.subjectId).name,
        blockedBy, canAccept: pending && !blockedBy, canReject: pending, canWithdraw: false,
      };
    }),
  };
}
