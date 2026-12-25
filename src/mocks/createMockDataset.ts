import type { ActiveMode } from "@/shared/navigation/types";
import type { AvailableTimeSlot, SessionSummary } from "@/types/domain";
import { makeAccounts, makeLearners } from "./data/accounts";
import { makeAppeals } from "./data/appeals";
import { makeAvailability } from "./data/availability";
import { makeBookings, makeBookingViews } from "./data/bookings";
import { makeChat } from "./data/chat";
import { makeDiscovery } from "./data/discovery";
import { makeLocations } from "./data/locations";
import { makeNotifications } from "./data/notifications";
import { makeEvents, makeScores } from "./data/reputations";
import { makeReviews, ratingFor } from "./data/reviews";
import { makeSessions } from "./data/sessions";
import { makeSettings } from "./data/settings";
import { makeSubjects } from "./data/subjects";
import { makeTutors, makeVerifications } from "./data/tutorProfiles";
import { authFixtures } from "./fixtures/auth";
import { attendanceScenarios } from "./scenarios/attendance";
import { discoveryScenarios } from "./scenarios/discovery";
import { local, mockClock, shift } from "./utils/mockClock";
import { byId } from "./utils/mockIds";

export function createMockDataset(referenceTime?: string | Date, seed = 0) {
  if (!Number.isSafeInteger(seed) || seed < 0) throw new RangeError("Expected a non-negative integer seed");
  const clock = mockClock(referenceTime);
  const accounts = makeAccounts();
  const demoAccount = accounts[0];
  const scores = makeScores(accounts, clock.today.date.slice(0, 7));
  const learnerProfiles = makeLearners(accounts, scores.learners);
  const tutors = makeTutors(accounts, scores.tutors, clock.now);
  const verifications = makeVerifications(tutors, clock.now);
  const { subjects, categories } = makeSubjects();
  const { locations, meetingPlaces, currentLocation } = makeLocations();
  const weekly = makeAvailability(clock, tutors.map(t => t.id));
  const { bookings, states } = makeBookings(clock, tutors, weekly, meetingPlaces, locations, seed % meetingPlaces.length);
  const bookingViews = makeBookingViews(bookings, tutors, scores.learners);
  const { sessions, attendance, cancellations } = makeSessions(bookings, states, tutors);
  const reviews = makeReviews(sessions, bookings);
  const ratings = new Map(tutors.map(t => [t.id, ratingFor(t.id, reviews)]));
  // Rated projection for the private profile screen. Phase 05B does not store ratings on TutorProfile.
  const tutorProfiles = tutors.map(t => {
    const rating = ratings.get(t.id);
    if (!rating) throw new Error("Missing review summary");
    return { ...t, ...rating };
  });
  const appeals = makeAppeals(sessions, bookings, tutors, reviews);
  const reputationEvents = makeEvents(cancellations, sessions, appeals[1].decidedAt);
  const { summaries, publicProfiles } = makeDiscovery(tutors, ratings, accounts, subjects, locations, verifications,
    currentLocation.point, demoAccount.id, sessions, bookings);

  const sessionViews = sessions.flatMap(s => {
    const booking = byId(bookings, s.bookingId);
    const tutor = byId(tutors, booking.tutorId);
    const people: [ActiveMode, string][] = [["learner", booking.learnerId], ["tutor", tutor.userId]];
    const participants = people.map(([mode, userId]) => ({ mode, userId, displayName: byId(accounts, userId).fullName }));
    const records = attendance.filter(a => a.sessionId === s.id);
    const review = reviews.find(r => r.sessionId === s.id);
    const cancellation = cancellations.find(c => c.sessionId === s.id);
    const checkInOpensAt = shift(booking.startAt, -10);
    const checkOutOpensAt = booking.endAt;
    const checkOutClosesAt = shift(booking.endAt, 10);
    return participants.map(({ mode, userId }) => {
      const own = records.find(a => a.userId === userId);
      const summary: SessionSummary = {
        ...s, booking, attendance: records, participants,
        myStatus: s.state === "confirmed" ? "upcoming" : s.state,
        cancellation: cancellation && { ...cancellation, canRespond: cancellation.canRespond && cancellation.actorMode !== mode },
        reviewEligibility: mode === "tutor" ? undefined : review
          ? { isReviewed: true, canReview: false, reviewId: review.id }
          : { isReviewed: false, canReview: s.state === "completed" },
        checkInOpensAt, checkOutOpensAt, checkOutClosesAt,
        canCancel: s.state === "confirmed",
        canCheckIn: s.state === "in_progress" && own?.status === "not_checked_in" && clock.now >= checkInOpensAt,
        canCheckOut: s.state === "in_progress" && own?.status === "checked_in" && clock.now >= checkOutOpensAt && clock.now <= checkOutClosesAt,
      };
      return { userId, mode, summary };
    });
  });

  // One concrete availability example: the free remainder after the first reservation.
  const first = bookings[0];
  const available: AvailableTimeSlot = { startAt: first.endAt, endAt: shift(first.startAt, 180) };
  const scenarios = {
    auth: authFixtures(clock.now),
    discovery: discoveryScenarios(summaries, locations, currentLocation.point),
    attendance: attendanceScenarios(sessions[0], bookings, tutors),
    restrictedLearner: scores.learners[22], restrictedTutor: scores.tutors[23],
    availableDate: { tutorId: first.tutorId, date: local(first.startAt).date, slots: [available] },
    teachingReference: clock.at(0, 14 * 60),
  };

  return {
    referenceTime: clock.now, seed, accounts, demoAccount, learnerProfiles, tutorProfiles, verifications,
    categories, subjects, locations, meetingPlaces, currentLocation, weekly, summaries, publicProfiles,
    bookings, bookingViews, sessions, attendance, sessionViews, cancellations, scores, reputationEvents, reviews, appeals,
    ...makeChat(accounts, tutors, subjects, bookings, sessions),
    notifications: makeNotifications(tutors, bookings, sessions, cancellations, appeals, reviews, verifications),
    ...makeSettings(accounts, sessions, bookings, tutors), scenarios,
  };
}

export type MockDataset = ReturnType<typeof createMockDataset>;
