import type { Account, BookingRequest, LearningSession, Coordinates, PublicLocation, Subject, TutorProfile, TutorPublicProfile, TutorSummary, TutorVerification } from "@/types/domain";
import { byId } from "../utils/mockIds";
import { distanceM, makeLocations } from "./locations";

// Development catalogue only. Never promote arbitrary owner-entered text to a public label.
const publicLabels = new Set([
  ...makeLocations().locations.map(area => area.label),
  "Khu A", "Khu B", "Khu đại học",
]);

function publicArea({ areaId, label, approximatePoint }: PublicLocation): PublicLocation {
  const { latitude, longitude } = approximatePoint;
  return {
    areaId,
    label: publicLabels.has(label) ? label : "Khu vực giảng dạy",
    approximatePoint: { latitude, longitude },
  };
}

export function completedByTutor(sessions: LearningSession[], bookings: BookingRequest[]) {
  const teachers = new Map(bookings.filter(b => b.status === "accepted").map(b => [b.id, b.tutorId]));
  const counts = new Map<string, number>();
  for (const session of sessions) {
    const key = teachers.get(session.bookingId);
    if (key && session.state === "completed" && !session.absentMode) counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return counts;
}

export function makeDiscovery(tutors: TutorProfile[], ratings: ReadonlyMap<string, Pick<TutorSummary, "ratingAverage" | "ratingCount">>,
  accounts: Account[], subjects: Subject[], locations: PublicLocation[], verifications: TutorVerification[],
  center: Coordinates, viewerId: string, sessions: LearningSession[], bookings: BookingRequest[]) {
  const counts = completedByTutor(sessions, bookings);
  const summaries: TutorSummary[] = [];
  const publicProfiles: TutorPublicProfile[] = [];
  for (const t of tutors) {
    const area = locations.find(a => a.areaId === t.areaId);
    const location = area && publicArea(area);
    const rating = ratings.get(t.id);
    if (!rating) throw new Error("Missing tutor projection " + t.id);
    const identity = {
      tutorId: t.id, displayName: byId(accounts, t.userId).fullName, school: t.school,
      subjects: t.subjectIds.map(key => byId(subjects, key)), hourlyRateVnd: t.hourlyRateVnd,
      verified: verifications.findLast(v => v.tutorId === t.id)?.status === "approved", ...rating,
    };
    const isSelf = t.userId === viewerId;
    const canBook = !!t.activatedAt && !isSelf && t.accepting && t.tutorReputation?.canAccept === true;
    const profile = { ...identity, bio: t.bio, major: t.major, canBook, isSelf, completedSessionCount: counts.get(t.id) ?? 0 };
    if (!location) {
      publicProfiles.push(profile);
      continue;
    }
    const summary = { ...identity, location, distanceM: distanceM(center, location.approximatePoint) };
    publicProfiles.push({ ...profile, location, distanceM: summary.distanceM });
    if (canBook) summaries.push(summary);
  }
  // A single collection for both map and list views, before user filters.
  return { summaries, publicProfiles };
}
