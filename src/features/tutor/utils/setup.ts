import type { Services } from "../../../services/createServices";
import type { ServiceResponse } from "../../../types/common";
import type { Account, Subject, TutorProfile, PublicLocation, TutorSetupInput, TutorVerification,
  VerificationPhoto, WeeklyAvailability } from "../../../types/domain";
import { teachingArea, compareSlots, rateAllowed, slotIssue, subjectsAllowed, type Interval } from "../../../services/tutorRules";
import { shortDate, timeRange } from "./tutorDetail";
import { collectPages } from "../../discovery/utils/filters";
import { formatVnd } from "../../discovery/utils/format";
import { isLocalPhoto } from "../../../services/evidence";

export type SetupData = {
  account: Account;
  tutor: TutorProfile | null;
  subjects: Subject[];
  week?: WeeklyAvailability;
  verification?: TutorVerification | null;
};

export async function loadSetup(api: Services, active: () => boolean): ServiceResponse<SetupData> {
  const [me, tutor, subjects] = await Promise.all([api.auth.getCurrentAccount(), api.profile.getTutorProfile("tutor"),
    collectPages(cursor => api.subject.listSubjects({ cursor, limit: 30 }), active)]);
  if (!me.ok) return me;
  if (!tutor.ok) return tutor;
  if (subjects && !subjects.ok) return subjects;
  if (!active() || !subjects || (tutor.data && tutor.data.userId !== me.data.id)) {
    return { ok: false, error: { code: "FORBIDDEN", message: "Không thể xác nhận tài khoản.", retryable: false } };
  }
  const data = { account: me.data, tutor: tutor.data, subjects: subjects.data };
  if (!tutor.data) return { ok: true, data };
  const [week, verification] = await Promise.all([api.availability.listWeekly(tutor.data.id), api.verification.getLatest()]);
  if (!week.ok) return week;
  if (!verification.ok) return verification;
  return { ok: true, data: { ...data, week: week.data, verification: verification.data } };
}

export type SetupDraft = {
  school: string;
  major: string;
  bio: string;
  fee: string;
  subjectIds: readonly string[];
  area?: PublicLocation;
  slots: readonly Interval[];
  accepting: boolean;
  photo?: VerificationPhoto;
};

export function initialDraft({ tutor, week }: SetupData): SetupDraft {
  return {
    school: tutor?.school ?? "", major: tutor?.major ?? "", bio: tutor?.bio ?? "",
    fee: tutor?.hourlyRateVnd ? String(tutor.hourlyRateVnd) : "", subjectIds: tutor?.subjectIds ?? [],
    area: tutor?.teachingArea, accepting: !!tutor?.activatedAt && tutor.accepting,
    slots: (week?.slots ?? []).map(({weekday,startMinute,endMinute}) => ({weekday,startMinute,endMinute})).sort(compareSlots),
  };
}

export function displayFee(text: string) {
  return /^\d+$/.test(text) && Number.isSafeInteger(Number(text)) ? formatVnd(Number(text)).slice(0,-1) : text;
}

export function replaceSlot(slots: readonly Interval[], index: number, value?: Interval) {
  const next = slots.filter((_, i) => i !== index);
  if (value) next.push(value);
  return next.sort(compareSlots);
}

export function intervalError(slots: readonly Interval[]) {
  const issue = slotIssue(slots);
  if (issue === "invalid") return "Giờ kết thúc phải sau giờ bắt đầu trong cùng ngày.";
  if (issue === "overlap") return "Khung giờ này trùng hoặc giao với lịch rảnh đã có.";
}

export function validateSetup(d: SetupDraft, catalogue: readonly Subject[]) {
  return {
    school: !d.school.trim() ? "Vui lòng nhập tên trường." : undefined,
    major: !d.major.trim() ? "Vui lòng nhập ngành học." : undefined,
    bio: !d.bio.trim() ? "Vui lòng giới thiệu về bạn." : undefined,
    fee: !/^\d+$/.test(d.fee) || !rateAllowed(Number(d.fee)) ?
      "Nhập số tiền chẵn, lớn hơn 0 và đủ nhỏ để tính học phí 2,5 giờ." : undefined,
    subjectIds: !subjectsAllowed(d.subjectIds, catalogue) ? "Chọn ít nhất một môn hợp lệ, không trùng." : undefined,
    area: !d.area || !teachingArea(d.area.approximatePoint) ? "Vui lòng xác nhận khu vực trên bản đồ." : undefined,
    slots: intervalError(d.slots),
    photo: d.photo && !isLocalPhoto(d.photo) ? "Ảnh không hợp lệ. Vui lòng chọn lại." : undefined,
  };
}

export function setupInput(data: SetupData, d: SetupDraft, requestId: string): TutorSetupInput {
  if (!d.area) throw Error("Chưa chọn khu vực.");
  return { requestId, expectedUserId: data.account.id, expectedTutorId: data.tutor?.id ?? null,
    expectedVersion: data.tutor?.version, weeklyVersion: data.week?.version,
    school: d.school.trim(), major: d.major.trim(), bio: d.bio.trim(), hourlyRateVnd: Number(d.fee),
    subjectIds: d.subjectIds, area: d.area, slots: d.slots, accepting: d.accepting, photo: d.photo };
}

export const clockLabel = (minute: number) =>
  String(Math.floor(minute / 60)).padStart(2, "0") + ":" + String(minute % 60).padStart(2, "0");

export function selectPhoto(current: VerificationPhoto | undefined, chosen: VerificationPhoto | undefined) {
  return chosen ?? current;
}

export type AvailabilityConflictItem = {
  id: string;
  kind: "confirmed" | "pending";
  summary: string;
};

function vnIntervalMinutes(startAt: string, endAt: string): { weekday: Interval["weekday"]; startMinute: number; endMinute: number } | null {
  const startMs = Date.parse(startAt);
  const endMs = Date.parse(endAt);
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) return null;
  const offset = 7 * 3600000;
  const startVn = new Date(startMs + offset);
  const endVn = new Date(endMs + offset);
  const jsDay = startVn.getUTCDay();
  const weekday = (jsDay === 0 ? 7 : jsDay) as Interval["weekday"];
  const startMinute = startVn.getUTCHours() * 60 + startVn.getUTCMinutes();
  let endMinute = endVn.getUTCHours() * 60 + endVn.getUTCMinutes();
  if (endMinute === 0) endMinute = 1440;
  return { weekday, startMinute, endMinute };
}

export function findAvailabilityConflicts(
  nextSlots: readonly Interval[],
  sessions: readonly {
    id: string;
    state: string;
    myStatus?: string;
    subjectName?: string;
    participants: readonly { userId: string; mode: string; displayName: string }[];
    booking: { learnerId: string; startAt: string; endAt: string };
  }[],
  requests: readonly {
    id: string;
    status: string;
    subjectName: string;
    startAt: string;
    endAt: string;
    learner: { displayName: string };
  }[],
  nowMs = Date.now(),
): AvailabilityConflictItem[] {
  const isCovered = (startAt: string, endAt: string) => {
    const target = vnIntervalMinutes(startAt, endAt);
    if (!target) return true;
    return nextSlots.some(
      (s) => s.weekday === target.weekday && s.startMinute <= target.startMinute && s.endMinute >= target.endMinute,
    );
  };
  const conflicts: AvailabilityConflictItem[] = [];
  for (const s of sessions) {
    const active = s.myStatus === "upcoming" || s.myStatus === "in_progress" || s.state === "confirmed";
    if (!active || Date.parse(s.booking.endAt) <= nowMs) continue;
    if (!isCovered(s.booking.startAt, s.booking.endAt)) {
      const learnerName = s.participants.find((p) => p.mode === "learner")?.displayName || "Học viên";
      const dateLabel = shortDate(new Date(Date.parse(s.booking.startAt) + 7 * 3600000).toISOString().slice(0, 10));
      conflicts.push({
        id: `session-${s.id}`,
        kind: "confirmed",
        summary: `• [Đã nhận] ${s.subjectName || "Buổi dạy"} · ${learnerName} (${timeRange(s.booking)}, ${dateLabel})`,
      });
    }
  }
  for (const r of requests) {
    if (r.status !== "pending" || Date.parse(r.endAt) <= nowMs) continue;
    if (!isCovered(r.startAt, r.endAt)) {
      const dateLabel = shortDate(new Date(Date.parse(r.startAt) + 7 * 3600000).toISOString().slice(0, 10));
      conflicts.push({
        id: `request-${r.id}`,
        kind: "pending",
        summary: `• [Chờ duyệt] ${r.subjectName} · ${r.learner.displayName} (${timeRange(r)}, ${dateLabel})`,
      });
    }
  }
  return conflicts;
}
