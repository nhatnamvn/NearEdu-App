import type { ISODateTime, Weekday } from "@/types/common";

// Asia/Ho_Chi_Minh is UTC+07 throughout the mock calendar. Never use the host timezone.
const minute = 60_000;
const offset = 420 * minute;
export const day = 1440;
export const shift = (iso: ISODateTime, minutes: number) =>
  new Date(Date.parse(iso) + minutes * minute).toISOString();

export function local(iso: ISODateTime) {
  const d = new Date(Date.parse(iso) + offset);
  const weekdays: Weekday[] = [7, 1, 2, 3, 4, 5, 6];
  return {
    date: d.toISOString().slice(0, 10),
    weekday: weekdays[d.getUTCDay()],
    minute: d.getUTCHours() * 60 + d.getUTCMinutes(),
  };
}

export function mockClock(referenceTime: Date | ISODateTime = new Date()) {
  // Interpret zone-less ISO input locally even on a development machine in another timezone.
  const input = typeof referenceTime !== "string" ? referenceTime
    : /^\d{4}-\d\d-\d\d$/.test(referenceTime) ? referenceTime + "T00:00:00+07:00"
    : /(?:Z|[+-]\d\d:?\d\d)$/i.test(referenceTime) ? referenceTime : referenceTime + "+07:00";
  const now = new Date(input).toISOString();
  const today = local(now);
  const midnight = new Date(today.date + "T00:00:00+07:00").toISOString();
  const at = (days: number, minutes = 0) => shift(midnight, days * day + minutes);
  return {
    now, today, at, yesterday: at(-1), tomorrow: at(1),
    nextMonday: at(8 - today.weekday),
    teachingHours: today.minute >= 420 && today.minute < 1290,
  };
}

export type MockClock = ReturnType<typeof mockClock>;
