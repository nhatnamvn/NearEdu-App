import type { StudyPeriod } from "../../types/domain";
import { available } from "../store/availability";
import { ensure, fold } from "../store/common";
import type { Context } from "../store/createMockStore";
import { policy } from "../store/policy";
import { local, mockClock, shift } from "../utils/mockClock";

const windows = {
  morning: [360, 720], afternoon: [720, 1080], evening: [1080, 1320],
} as const;

// Provisional horizon: today and the following 13 local dates, including occupied lessons.
function dates(c: Context) {
  const clock = mockClock(c.now);
  return Array.from({ length: 14 }, (_, index) => {
    const start = clock.at(index);
    return { ...local(start), start };
  });
}

export function matchPeriods(c: Context, periods: readonly StudyPeriod[]) {
  const weekend = periods.includes("weekend");
  const parts = periods.filter(p => p !== "weekend");
  ensure(parts.every(p => Object.hasOwn(windows, p)));
  const days = dates(c).filter(day => !weekend || day.weekday >= 6);
  return (key: string) => days.some(day => available(c, key, day.date).some(slot =>
    !parts.length || parts.some(part => {
      const [from, to] = windows[part];
      const start = shift(day.start, from);
      const end = shift(day.start, to);
      return shift(slot.startAt > start ? slot.startAt : start, Math.min(...policy.durations)) <=
        (slot.endAt < end ? slot.endAt : end);
    })
  ));
}

export function hasEvenings(c: Context, key: string) {
  const days = dates(c);
  return [2, 4].every(weekday => days.some(day => day.weekday === weekday &&
    available(c, key, day.date).some(s => s.startAt <= shift(day.start, 1080) && s.endAt >= shift(day.start, 1260))));
}

// The mock recognizes four existing scenarios, not arbitrary natural-language constraints.
export function scenarioSubject(need: string) {
  const text = fold(need).replace(/\s+/g, " ");
  const topics = [
    [/\bgiai tich 1\b/, "subject-016"],
    [/\btoan thpt\b/, "subject-009"],
    [/\bc\+\+/, "subject-022"],
    [/\bielts\b/, "subject-026"],
  ] as const;
  const matches = topics.filter(([pattern]) => pattern.test(text));
  return matches.length === 1 ? matches[0][1] : undefined;
}
