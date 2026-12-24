import { saveWeek } from "../store/tutorSetup";
import type { Services } from "../../services/createServices";
import type { Coordinates, TutorSearchFilter, TutorSummary } from "../../types/domain";
import { areaAndRate } from "../scenarios/discovery";
import { makeDiscovery } from "../data/discovery";
import { distanceM } from "../data/locations";
import { ratingFor } from "../data/reviews";
import { mockClock } from "../utils/mockClock";
import { ensure, fold, found, get, page, validPoint } from "../store/common";
import { type Context, type MockStore } from "../store/createMockStore";
import { learnerScore, publicReviews, tutorScore } from "../store/mockSelectors";
import { hasEvenings, matchPeriods, scenarioSubject } from "./discoveryFilters";
import { available, validDate, weekly } from "../store/availability";

function projections(c: Context, center: Coordinates) {
  ensure(validPoint(center));
  const db = c.db;
  const reviews = publicReviews(db);
  const ratings = new Map(db.tutors.map(t => [t.id,ratingFor(t.id,reviews)]));
  const result = makeDiscovery(db.tutors.map(t => ({ ...t, tutorReputation: tutorScore(db,t.userId) })),ratings,db.accounts,db.subjects,db.locations,
    db.verifications,center,c.userId,db.sessions,db.bookings);
  for (const p of [...result.publicProfiles,...result.summaries]) {
    p.avatarUrl = get(db.accounts,get(db.tutors,p.tutorId).userId).avatarUrl;
  }
  return result;
}

function minutes(time: string) {
  ensure(/^([01]\d|2[0-3]):[0-5]\d$/.test(time));
  const [h,m] = time.split(":").map(Number);
  return h * 60 + m;
}

function search(c: Context, f: TutorSearchFilter) {
  const min = f.priceRange?.minVnd ?? 0;
  const max = f.priceRange?.maxVnd ?? Number.MAX_SAFE_INTEGER;
  ensure(min >= 0 && min <= max && [2000,5000,10000].includes(f.radiusM));
  const query = fold(f.query ?? "");
  const time = f.timeFilter;
  let matchesTime = (_id: string) => true;
  if (time) {
    const start = minutes(time.from);
    const end = minutes(time.to);
    ensure(start < end);
    const date = time.date;
    if (date) {
      validDate(date);
      const day = mockClock(date);
      ensure(!time.weekday || time.weekday === day.today.weekday);
      matchesTime = key => available(c,key,date).some(s => s.startAt <= day.at(0,start) && s.endAt >= day.at(0,end));
    } else {
      matchesTime = key => weekly(c,key).slots.some(s => (!time.weekday || time.weekday === s.weekday) &&
        s.startMinute <= start && s.endMinute >= end);
    }
  }
  const matchesPeriod = f.periods?.length ? matchPeriods(c, f.periods) : undefined;
  const selected = projections(c,f.center).summaries.filter(t =>
    fold(t.displayName).includes(query) && (!f.verifiedOnly || t.verified) && t.distanceM <= f.radiusM &&
    t.hourlyRateVnd >= min && t.hourlyRateVnd <= max && matchesTime(t.tutorId) &&
    (!matchesPeriod || matchesPeriod(t.tutorId)) &&
    (!f.subjectIds.length || t.subjects.some(s => f.subjectIds.includes(s.id))));
  const sort = (t: TutorSummary) => {
    switch (f.sort) {
      case "price_asc": return t.hourlyRateVnd;
      case "price_desc": return -t.hourlyRateVnd;
      case "rating": return -(t.ratingAverage ?? 0);
      default: return t.distanceM;
    }
  };
  return selected.sort((a,b) => sort(a) - sort(b) || a.tutorId.localeCompare(b.tutorId));
}

export function discoveryHandlers({run}: MockStore) {
  const discovery = {
    searchTutors: (filter: TutorSearchFilter) => run("discovery.searchTutors", c => page(search(c,filter),filter)),
    getTutorDetail: (key,center) => run("discovery.getTutorDetail", c => {
      ensure(typeof key === "string" && /^tutor-(?:mock-)?\d+$/.test(key));
      const tutor = get(c.db.tutors, key);
      ensure(tutor.activatedAt && tutor.accepting && tutorScore(c.db, tutor.userId).canAccept, "FORBIDDEN");
      const p = found(projections(c,center ?? c.db.center).publicProfiles.find(t => t.tutorId === key));
      const viewerRestricted = !learnerScore(c.db,c.userId).canBook;
      return { ...p, distanceM: center ? p.distanceM : undefined,
        canBook: !!p.canBook && !viewerRestricted, viewerRestricted };
    }),
    getRecommendations: f => run("discovery.getRecommendations", c => {
      const subject = f.need === undefined ? undefined : scenarioSubject(f.need);
      if (f.need !== undefined && !subject) return page([], f);
      const rows = search(c,f);
      const seen = new Set<string>();
      const matches = c.db.recommendations.flatMap(plan => plan.matches.flatMap(match => {
        if (subject && subject !== plan.subjectId) return [];
        const key = match.tutorId;
        const t = rows.find(row => row.tutorId === key);
        if (!t || seen.has(key) || !t.subjects.some(s => s.id === plan.subjectId) ||
          (f.subjectIds.length && !f.subjectIds.includes(plan.subjectId))) return [];
        if (plan.subjectId === "subject-016" && ![2,4].every(day => weekly(c,key).slots.some(s =>
          s.weekday === day && s.startMinute <= 1080 && s.endMinute >= 1260))) return [];
        if (plan.subjectId === "subject-009" && t.hourlyRateVnd >= 150000) return [];
        if (plan.subjectId === "subject-026" && distanceM(c.db.dorm,t.location.approximatePoint) > 2000) return [];
        if (subject === "subject-016" && !hasEvenings(c, key)) return [];
        seen.add(key);
        return [{ tutorId: key, ...(subject ? { tutor: t, subjectId: subject } : {}), reasons: [match.reasons[0], areaAndRate(t)] }];
      }));
      return page(matches,f);
    }),
  } satisfies Services["discovery"];

  const availability: Services["availability"] = {
    listWeekly: key => run("availability.listWeekly", c => weekly(c,key)),
    getAvailableDate: input => run("availability.getAvailableDate", c => available(c,input.tutorId,input.date)),
    saveWeekly: input => run("availability.saveWeekly", c => saveWeek(c, input), input),
  };
  return { discovery, availability };
}
