import type { AvailableTimeSlot, Coordinates, CreateBookingInput, TutorPublicProfile } from "../../../types/domain";
import { bookingDurations, bookingQuote } from "../../../services/bookingRules";
import { validPoint } from "../../discovery/utils/mapBridge";
import { localDate, reviewDate, timeRange } from "../../tutor/utils/tutorDetail";

const minute = 60000;
const step = 30 * minute;

export function starts(slots: readonly AvailableTimeSlot[], duration: number, now: number) {
  const result = new Set<string>();
  if (!bookingDurations.includes(duration)) return [];
  for (const slot of slots) {
    const start = Math.max(Date.parse(slot.startAt), now + 1);
    const end = Date.parse(slot.endAt);
    for (let ms = Math.ceil(start / step) * step; ms + duration * minute <= end; ms += step)
      result.add(new Date(ms).toISOString());
  }
  return [...result].sort();
}

export function interval(startAt: string, duration: number) {
  return timeRange({ startAt, endAt: new Date(Date.parse(startAt) + duration * minute).toISOString() });
}

export function lessonDate(startAt: string) {
  const weekday = new Date(localDate(Date.parse(startAt)) + "T00:00:00Z").getUTCDay();
  return (weekday ? "Thứ " + (weekday + 1) : "Chủ nhật") + ", " + reviewDate(startAt);
}

export type Draft = {
  subjectId: string;
  date: string;
  startAt: string;
  duration: number;
  point?: Coordinates;
  label: string;
  directions: string;
  note: string;
};

export function bookingNotice(profile: TutorPublicProfile) {
  if (profile.isSelf) return "Bạn không thể đặt lịch với chính mình.";
  if (profile.canBook) return;
  if (profile.viewerRestricted) return "Bạn đang bị hạn chế đặt lịch. Hãy kiểm tra uy tín trong Hồ sơ.";
  return "Hiện chưa thể đặt lịch với gia sư này. Hãy chọn gia sư khác.";
}

export function suggestedSubject(profile: TutorPublicProfile, subjectId?: string) {
  return profile.canBook && !profile.isSelf && profile.subjects.some(s => s.id === subjectId) ? subjectId : undefined;
}

export function validateDraft(profile: TutorPublicProfile, draft: Draft, times: readonly string[]) {
  const { subjectId, date, startAt, duration, point, label, directions, note } = draft;
  const total = bookingQuote(profile.hourlyRateVnd, duration);
  const subject = profile.subjects.find(item => item.id === subjectId);
  const startMs = Date.parse(startAt);
  const validStart = Number.isFinite(startMs) && times.includes(startAt) && localDate(startMs) === date;
  const missing = [
    !subject && "môn học", !date && "ngày học", !validStart && "giờ bắt đầu",
    !validPoint(point) && "điểm hẹn", !label.trim() && "mô tả địa điểm",
  ].filter(Boolean);
  const input: Omit<CreateBookingInput, "requestId"> | undefined =
    !missing.length && point && total && !profile.isSelf && profile.canBook ? {
      tutorId: profile.tutorId, subjectId, startAt, durationMinutes: duration, expectedRateVnd: profile.hourlyRateVnd,
      meetingPlace: { point, label: label.trim(), directionsNote: directions.trim() || undefined },
      note: note.trim() || undefined,
    } : undefined;
  return { input, subject, total, missing: missing.join(", ") };
}
