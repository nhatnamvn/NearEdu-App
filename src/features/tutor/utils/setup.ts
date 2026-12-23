import type { Services } from "../../../services/createServices";
import type { ServiceResponse } from "../../../types/common";
import type { Account, Subject, TutorProfile, PublicLocation, TutorSetupInput, TutorVerification,
  VerificationPhoto, WeeklyAvailability } from "../../../types/domain";
import { teachingArea, compareSlots, rateAllowed, slotIssue, subjectsAllowed, type Interval } from "../../../services/tutorRules";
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
