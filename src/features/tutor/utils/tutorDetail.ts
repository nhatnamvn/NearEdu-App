import type { AvailabilityService } from "@/services/contracts";
import type { ServiceResponse } from "@/types/common";
import type { AvailableTimeSlot, TutorReview } from "@/types/domain";

// Vietnam uses UTC+7 all year. Calendar labels must not depend on the device's timezone.
const day = 86400000;
const offset = 7 * 3600000;
const localISO = (ms: number) => new Date(ms + offset).toISOString();
export function localDate(ms: number) {
  return localISO(ms).slice(0, 10);
}
export function shortDate(date: string) {
  return date.slice(8, 10) + "/" + date.slice(5, 7);
}
export function reviewDate(instant: string) {
  const ms = Date.parse(instant);
  if (!Number.isFinite(ms)) return "";
  const date = localDate(ms);
  return shortDate(date) + "/" + date.slice(0, 4);
}
export function timeRange(slot: AvailableTimeSlot) {
  const start = localISO(Date.parse(slot.startAt)).slice(11, 16);
  const end = localISO(Date.parse(slot.endAt)).slice(11, 16);
  return start + "–" + (end === "00:00" ? "24:00" : end);
}

export type TutorDay = { date: string; label: string; slots: readonly AvailableTimeSlot[] };
export async function loadWeek(service: AvailabilityService, tutorId: string, now: number): ServiceResponse<TutorDay[]> {
  const dates = Array.from({ length: 7 }, (_, i) => localDate(now + i * day));
  const results = await Promise.all(dates.map(date => service.getAvailableDate({ tutorId, date })));
  const days: TutorDay[] = [];
  for (const [index, result] of results.entries()) {
    if (!result.ok) return result;
    const date = dates[index];
    const weekday = new Date(date + "T00:00:00Z").getUTCDay();
    const slots = result.data.filter(slot => Date.parse(slot.startAt) >= now && localDate(Date.parse(slot.startAt)) === date &&
      Date.parse(slot.endAt) > Date.parse(slot.startAt))
      .sort((a, b) => Date.parse(a.startAt) - Date.parse(b.startAt));
    days.push({ date, label: weekday ? "Thứ " + (weekday + 1) : "Chủ nhật", slots });
  }
  return { ok: true, data: days };
}

export function mergeReviews(previous: readonly TutorReview[], next: readonly TutorReview[]) {
  return Array.from(new Map([...previous, ...next].map(r => [r.id, r])).values());
}

export function validTutorId(id: unknown): id is string {
  return typeof id === "string" && /^[\w-]+$/.test(id) && !id.startsWith("user-");
}
