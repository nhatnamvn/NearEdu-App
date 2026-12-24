import type { BookingRequest, BookingStatus, MeetingLocation, ReputationSummary, SessionStatus, TutorProfile, WeeklyAvailability } from "@/types/domain";
import { day, local, shift, type MockClock } from "../utils/mockClock";
import { byId, id } from "../utils/mockIds";
import { distanceM } from "./locations";
import type { PublicLocation } from "@/types/domain";

// [learner account number, tutor profile number]. Stable ordering also anchors the scenario IDs.
const pairs: [number, number][] = [
  [1,2],[1,3],[1,6],[1,7],[25,1],[26,1],[27,1],[28,8],[29,4],[30,5], // upcoming
  [31,11],[32,12], // live window
  [28,1],[29,1],[30,1],[31,1],[1,4],[1,5],[1,8],[1,9],[32,2],[33,2],[34,3],
  [35,6],[36,7],[37,10],[38,13],[39,14],[40,15],[25,16],[1,17],[26,1],[27,18],[33,19], // completed
  [1,5],[32,1],[1,6],[1,19], // cancellations
  [1,10],[34,1], // absence reports
  [1,15],[1,18],[1,20],[35,1],[36,1],[37,1],[38,21],[39,22],[40,23],[25,16], // pending
  [1,2],[1,3],[28,1],[29,7],[30,8],[31,9], // declined
  [1,4],[25,1],[32,14],[33,16], // withdrawn
];

const reasons = ["Trùng lịch học tại trường.", "Không thể di chuyển đến điểm hẹn.",
  "Có lịch cá nhân phát sinh.", "Không phù hợp khung giờ."];

function sessionState(n: number, live: boolean): SessionStatus {
  if (n <= 10) return "confirmed";
  if (n <= 12) return live ? "in_progress" : "confirmed";
  if (n <= 34) return "completed";
  if (n <= 38) return "cancelled";
  return n === 39 ? "ended_for_absence" : "absence_confirmed";
}

export function makeBookings(clock: MockClock, tutors: TutorProfile[], weekly: WeeklyAvailability[],
  places: MeetingLocation[], areas: PublicLocation[], seed: number) {
  const bookings: BookingRequest[] = [];
  const states: SessionStatus[] = [];
  // Reserve both accounts, including when the same person appears in the other mode.
  const occupied = new Map<string, BookingRequest[]>();
  for (const [i, [learner, teacher]] of pairs.entries()) {
    const n = i + 1;
    const tutor = tutors[teacher - 1];
    const learnerId = id("user", learner);
    const people = [learnerId, tutor.userId];
    const status: BookingStatus = n <= 40 ? "accepted" : n <= 50 ? "pending" : n <= 56 ? "rejected" : "withdrawn";
    const state = status === "accepted" ? sessionState(n, clock.teachingHours) : undefined;
    if (state) states.push(state);
    const live = state === "in_progress";
    const future = state === "confirmed" || status === "pending";
    const durationMinutes = live ? 150 : n === 5 ? 90 : [60,90,120,150][i % 4];
    const slots = weekly[teacher - 1].slots;
    // Keep the open late cancellation and unresolved absence fresh without making future decisions.
    let firstDay = future ? (status === "pending" ? 8 : 1) : -2 - (i % 8);
    if (n === 38) firstDay = clock.today.minute >= 400 ? 0 : -1;
    if (n === 39) firstDay = clock.today.minute >= 1135 ? 0 : -1;
    let startAt = "";
    for (let k = 0; k < 56 && !startAt; k++) {
      const date = live ? 0 : firstDay + (future ? k : -k);
      const weekday = local(clock.at(date)).weekday;
      for (const slot of slots.filter(s => s.weekday === weekday)) {
        const minute = live && clock.today.minute >= 1260 ? 1140 : slot.startMinute;
        const candidate = clock.at(date, minute);
        if (people.some(person => occupied.get(person)?.some(b =>
          candidate < b.endAt && b.startAt < shift(candidate, durationMinutes)))) continue;
        startAt = candidate;
        break;
      }
    }
    if (!startAt) throw new Error("No mock slot for booking " + n);
    // Store primitive snapshots so a later profile edit cannot change a historical quote.
    const rateSnapshotVnd = tutor.hourlyRateVnd;
    const meetingPlace = places[(i + seed) % places.length];
    const area = areas.find(a => a.areaId === tutor.areaId);
    const booking: BookingRequest = {
      id: id("booking", n), learnerId, tutorId: tutor.id, status, version: status === "pending" ? "1" : "2",
      subjectId: tutor.subjectIds[i % tutor.subjectIds.length], meetingPlace,
      startAt, endAt: shift(startAt, durationMinutes), durationMinutes,
      rateSnapshotVnd, quotedVnd: rateSnapshotVnd * durationMinutes / 60,
      createdAt: future ? shift(clock.now, -120 - n * 12) : shift(startAt, -2 * day),
      distanceM: area && distanceM(area.approximatePoint, meetingPlace.point),
      rejectionReason: status === "rejected" ? reasons[i % reasons.length] : undefined,
      note: i % 3 === 0 ? "Mình sẽ mang theo đề cương và các bài còn vướng." : undefined,
    };
    bookings.push(booking);
    for (const person of people) occupied.set(person, [...(occupied.get(person) ?? []), booking]);
  }
  return { bookings, states };
}

// The same request carries different actions depending on the viewer.
export function makeBookingViews(bookings: BookingRequest[], tutors: TutorProfile[], learners: ReputationSummary<"learner">[]) {
  return bookings.flatMap(b => {
    const tutor = byId(tutors, b.tutorId);
    const pending = b.status === "pending";
    const learnerReputation = learners.find(r => r.userId === b.learnerId);
    return [
      { mode: "learner" as const, userId: b.learnerId,
        booking: { ...b, canWithdraw: pending, canAccept: false, canReject: false } satisfies BookingRequest },
      { mode: "tutor" as const, userId: tutor.userId,
        booking: { ...b, learnerReputation, canWithdraw: false, canAccept: pending && tutor.accepting,
          canReject: pending } satisfies BookingRequest },
    ];
  });
}
