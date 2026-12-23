import type { TimeInterval } from "../../types/common";
import { mockClock, shift } from "../utils/mockClock";
import { ensure, found, get } from "./common";
import type { Context } from "./createMockStore";
import { policy } from "./policy";

export const weekly = (c: Context, key: string) => found(c.db.weekly.find(w => w.tutorId === key));
export const overlaps = (a: TimeInterval, b: TimeInterval) => a.startAt < b.endAt && b.startAt < a.endAt;

function occupied(c: Context, users: string[]) {
  return c.db.sessions.filter(s => s.state === "confirmed" || s.state === "in_progress")
    .map(s => get(c.db.bookings,s.bookingId))
    .filter(b => users.includes(b.learnerId) || users.includes(get(c.db.tutors,b.tutorId).userId));
}

export function validDate(value: string) {
  ensure(/^\d{4}-\d\d-\d\d$/.test(value) && Number.isFinite(Date.parse(value)) &&
    mockClock(value).today.date === value);
}

export function available(c: Context, tutorId: string, date: string, learnerId = c.userId) {
  validDate(date);
  const t = get(c.db.tutors,tutorId);
  if (!t.activatedAt || !t.accepting || !c.db.scores.tutors.some(r => r.userId === t.userId && r.canAccept)) return [];
  const day = mockClock(date);
  const nextMinute = shift(c.now.slice(0,16) + ":00.000Z",1);
  let free = weekly(c,tutorId).slots.filter(s => s.weekday === day.today.weekday)
    .map(s => ({ startAt: day.at(0,s.startMinute), endAt: day.at(0,s.endMinute) }))
    .map(s => ({ ...s, startAt: s.startAt < nextMinute ? nextMinute : s.startAt }))
    .filter(s => s.startAt < s.endAt);
  for (const busy of occupied(c,[learnerId,t.userId])) {
    free = free.flatMap(slot => {
      if (!overlaps(slot,busy)) return [slot];
      const parts: TimeInterval[] = [];
      if (slot.startAt < busy.startAt) parts.push({ ...slot, endAt: busy.startAt });
      if (slot.endAt > busy.endAt) parts.push({ ...slot, startAt: busy.endAt });
      return parts;
    });
  }
  return free.filter(s => shift(s.startAt,Math.min(...policy.durations)) <= s.endAt).sort((a,b) => a.startAt.localeCompare(b.startAt));
}
