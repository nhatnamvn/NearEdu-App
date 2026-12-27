import type { PaginatedResult, Weekday } from "@/types/common";
import type {
  Account,
  Appeal,
  AppealType,
  AppNotification,
  AttendanceRecord,
  AvailabilitySlot,
  AvailableTimeSlot,
  BookingRequest,
  Conversation,
  ConversationParticipant,
  LearnerLesson,
  LearnerProfile,
  Message,
  ReputationSummary,
  Review,
  SessionDisplayStatus,
  SessionStatus,
  SessionSummary,
  Subject,
  TeachingRequest,
  TutorPublicProfile,
  TutorReview,
  TutorSummary,
  TutorVerification,
  UpcomingSessionBanner,
} from "@/types/domain";
import type { ActiveMode } from "@/shared/navigation/types";

export const DEFAULT_SUBJECTS: readonly Subject[] = [
  { id: "Giải tích 1", name: "Giải tích 1", category: { id: "math", name: "Toán học" } },
  { id: "Giải tích 2", name: "Giải tích 2", category: { id: "math", name: "Toán học" } },
  { id: "Đại số tuyến tính", name: "Đại số tuyến tính", category: { id: "math", name: "Toán học" } },
  { id: "Toán rời rạc", name: "Toán rời rạc", category: { id: "math", name: "Toán học" } },
  { id: "Xác suất thống kê", name: "Xác suất thống kê", category: { id: "math", name: "Toán học" } },
  { id: "Vật lý đại cương", name: "Vật lý đại cương", category: { id: "physics", name: "Vật lý" } },
  { id: "Lập trình C++", name: "Lập trình C++", category: { id: "it", name: "CNTT" } },
  { id: "Lập trình Python", name: "Lập trình Python", category: { id: "it", name: "CNTT" } },
  { id: "Cấu trúc dữ liệu & Giải thuật", name: "Cấu trúc dữ liệu & Giải thuật", category: { id: "it", name: "CNTT" } },
  { id: "Cơ sở dữ liệu", name: "Cơ sở dữ liệu", category: { id: "it", name: "CNTT" } },
  { id: "Lập trình Web", name: "Lập trình Web", category: { id: "it", name: "CNTT" } },
  { id: "Lập trình Di động", name: "Lập trình Di động", category: { id: "it", name: "CNTT" } },
  { id: "Tiếng Anh giao tiếp", name: "Tiếng Anh giao tiếp", category: { id: "lang", name: "Ngoại ngữ" } },
  { id: "IELTS", name: "IELTS", category: { id: "lang", name: "Ngoại ngữ" } },
  { id: "TOEIC", name: "TOEIC", category: { id: "lang", name: "Ngoại ngữ" } },
  { id: "Toán 12", name: "Toán 12", category: { id: "school", name: "Phổ thông" } },
  { id: "Hóa học", name: "Hóa học", category: { id: "school", name: "Phổ thông" } },
];

export const DAY_KEY_BY_WEEKDAY: Record<Weekday, string> = {
  1: "T2", 2: "T3", 3: "T4", 4: "T5", 5: "T6", 6: "T7", 7: "CN",
};

export const WEEKDAY_BY_DAY_KEY: Record<string, Weekday> = {
  T2: 1, T3: 2, T4: 3, T5: 4, T6: 5, T7: 6, CN: 7,
};

export function currentVnMonth(): string {
  const vn = new Date(Date.now() + 7 * 3600000);
  return vn.toISOString().slice(0, 7);
}

export function vnIso(date: string, hhmm: string): string {
  return `${date}T${hhmm}:00+07:00`;
}

export function splitVnIso(iso: string): { date: string; time: string } {
  const ms = Date.parse(iso);
  const vn = new Date((Number.isFinite(ms) ? ms : Date.now()) + 7 * 3600000);
  const str = vn.toISOString();
  return { date: str.slice(0, 10), time: str.slice(11, 16) };
}

export function addMinutesToTime(hhmm: string, minutes: number): string {
  const [h, m] = hhmm.split(":").map(Number);
  const total = (h * 60 + m + minutes) % 1440;
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

export function minutesToTime(minutes: number): string {
  const clamped = Math.max(0, Math.min(1439, Math.round(minutes)));
  return `${String(Math.floor(clamped / 60)).padStart(2, "0")}:${String(clamped % 60).padStart(2, "0")}`;
}

export function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function shiftIsoMinutes(iso: string, minutes: number): string {
  return new Date(Date.parse(iso) + minutes * 60000).toISOString();
}

export function splitSchoolMajor(raw: string): { school: string; major: string } {
  const s = (raw || "").trim();
  for (const sep of [" • ", "•", " - ", " – ", " | ", ", "]) {
    if (s.includes(sep)) {
      const [school, major] = s.split(sep, 2);
      return { school: school.trim(), major: major.trim() };
    }
  }
  return { school: s, major: "" };
}

export function toSubject(name: string): Subject {
  const found = DEFAULT_SUBJECTS.find((s) => s.name.toLowerCase() === name.toLowerCase());
  return found ?? { id: name, name, category: { id: "other", name: "Khác" } };
}

export function wrapPage<T>(items: readonly T[]): PaginatedResult<T> {
  return { items, nextCursor: null };
}

export interface BackendMeDto {
  id: number;
  full_name: string;
  email: string;
  phone: string;
  avatar_url?: string | null;
  role: string;
  active_mode: ActiveMode;
  notifications_enabled: boolean;
  has_tutor_profile: boolean;
  learner_reputation: number;
  learner_rep_month: string;
  tutor_summary?: {
    id: number;
    is_verified: boolean;
    verification_status: string;
    is_accepting_classes: boolean;
    rating_avg: number;
    rating_count: number;
    tutor_reputation: number;
    tutor_rep_month: string;
  } | null;
}

export interface BackendTutorDto {
  id: number;
  user_id: number;
  full_name: string;
  avatar_url?: string | null;
  school_major: string;
  bio: string;
  hourly_rate: number;
  subjects: string[];
  area_label: string;
  area_lat: number;
  area_lng: number;
  availability: Record<string, { start: string; end: string }[]>;
  is_verified: boolean;
  is_accepting_classes: boolean;
  rating_avg: number;
  rating_count: number;
  completed_lessons: number;
  distance_km?: number | null;
  verification_status?: string;
  verification_note?: string | null;
  verification_image_url?: string | null;
  tutor_reputation?: number;
  tutor_rep_month?: string;
  reviews?: {
    id: number;
    rating: number;
    chips?: string[];
    comment?: string;
    learner_name: string;
    created_at: string;
  }[];
}

export interface BackendBookingDto {
  id: number;
  viewer_role?: ActiveMode;
  subject: string;
  lesson_date: string;
  start_time: string;
  end_time: string;
  duration_hours: number;
  hourly_rate?: number;
  hourly_rate_snapshot?: number;
  total_fee: number;
  location_label: string;
  location_lat: number;
  location_lng: number;
  note: string;
  status: string;
  reject_reason?: string | null;
  cancel_requested_by?: ActiveMode | null;
  cancel_reason?: string | null;
  cancel_requested_at?: string | null;
  calendar_saved: boolean;
  checked_in_at?: string | null;
  checked_out_at?: string | null;
  is_reviewed: boolean;
  can_review: boolean;
  review?: {
    id: number;
    booking_id: number;
    learner_id: number;
    tutor_profile_id: number;
    rating: number;
    chips?: string[];
    comment: string;
    can_appeal: boolean;
    created_at: string;
  } | null;
  my_appeals?: {
    id: number;
    appeal_type: string;
    reporter_id?: number;
    reporter_role?: ActiveMode;
    review_id?: number | null;
    reason: string;
    status: "pending" | "approved" | "rejected";
    admin_note?: string | null;
    created_at: string;
  }[];
  learner: { id: number; full_name: string; reputation_display: string };
  tutor: { profile_id: number; user_id: number; full_name: string; is_verified: boolean };
  created_at: string;
}

export interface BackendAppealDto {
  id: number;
  booking_id: number;
  appeal_type: string;
  reporter_id?: number;
  reporter_role: ActiveMode;
  review_id?: number | null;
  reason: string;
  evidence_urls: string[];
  status: "pending" | "approved" | "rejected";
  admin_note?: string | null;
  created_at: string;
}

export function mapAccount(u: BackendMeDto): Account {
  return {
    id: String(u.id),
    version: "1",
    email: u.email,
    phone: u.phone,
    fullName: u.full_name,
    avatarUrl: u.avatar_url ?? undefined,
    activeMode: u.active_mode,
  };
}

export function mapReputation<M extends ActiveMode>(
  userId: string,
  mode: M,
  score: number,
  month: string,
): ReputationSummary<M> {
  const active = score > 0;
  const base = {
    userId,
    month,
    score,
    status: active ? "active" : "restricted",
  } as const;
  return (mode === "learner"
    ? { ...base, mode: "learner", canBook: active }
    : { ...base, mode: "tutor", canAccept: active }) as unknown as ReputationSummary<M>;
}

export function mapLearnerProfile(u: BackendMeDto): LearnerProfile {
  return {
    account: mapAccount(u),
    learnerReputation: mapReputation(String(u.id), "learner", u.learner_reputation, u.learner_rep_month),
  };
}

export function mapTutorSummary(t: BackendTutorDto): TutorSummary {
  const { school } = splitSchoolMajor(t.school_major);
  return {
    tutorId: String(t.id),
    displayName: t.full_name,
    avatarUrl: t.avatar_url ?? undefined,
    school,
    subjects: (t.subjects ?? []).map(toSubject),
    hourlyRateVnd: t.hourly_rate,
    location: {
      areaId: `area-${t.id}`,
      label: t.area_label,
      approximatePoint: { latitude: t.area_lat, longitude: t.area_lng },
    },
    distanceM: t.distance_km != null ? Math.round(t.distance_km * 1000) : 0,
    verified: t.is_verified,
    ratingAverage: t.rating_count > 0 ? t.rating_avg : null,
    ratingCount: t.rating_count,
  };
}

export function mapTutorPublicProfile(t: BackendTutorDto, currentUserId: string | null): TutorPublicProfile {
  const summary = mapTutorSummary(t);
  const { major } = splitSchoolMajor(t.school_major);
  const isSelf = currentUserId !== null && String(t.user_id) === currentUserId;
  return {
    ...summary,
    distanceM: t.distance_km != null ? Math.round(t.distance_km * 1000) : undefined,
    major,
    bio: t.bio,
    isSelf,
    completedSessionCount: t.completed_lessons,
    canBook: !isSelf && t.is_accepting_classes,
  };
}

export function mapAvailabilitySlots(
  tutorId: string,
  availability: Record<string, { start: string; end: string }[]>,
): AvailabilitySlot[] {
  const slots: AvailabilitySlot[] = [];
  for (const [dayKey, list] of Object.entries(availability ?? {})) {
    const weekday = WEEKDAY_BY_DAY_KEY[dayKey];
    if (!weekday || !Array.isArray(list)) continue;
    list.forEach((item, idx) => {
      slots.push({
        id: `${tutorId}-${dayKey}-${idx}`,
        weekday,
        startMinute: timeToMinutes(item.start),
        endMinute: timeToMinutes(item.end),
      });
    });
  }
  return slots;
}

export function slotsToBackendAvailability(
  slots: readonly Omit<AvailabilitySlot, "id">[],
): Record<string, { start: string; end: string }[]> {
  const out: Record<string, { start: string; end: string }[]> = {};
  for (const slot of slots) {
    const key = DAY_KEY_BY_WEEKDAY[slot.weekday];
    if (!out[key]) out[key] = [];
    out[key].push({ start: minutesToTime(slot.startMinute), end: minutesToTime(slot.endMinute) });
  }
  return out;
}

export function intervalsForDate(
  date: string,
  availability: Record<string, { start: string; end: string }[]>,
): AvailableTimeSlot[] {
  const d = new Date(`${date}T12:00:00+07:00`);
  const jsDay = d.getUTCDay(); // 0 = Sun
  const isoDay: Weekday = jsDay === 0 ? 7 : (jsDay as Weekday);
  const list = availability?.[DAY_KEY_BY_WEEKDAY[isoDay]] ?? [];
  return list.map((slot) => ({
    startAt: vnIso(date, slot.start),
    endAt: vnIso(date, slot.end),
  }));
}

export function mapBookingStatus(raw: string): BookingRequest["status"] {
  if (raw === "pending") return "pending";
  if (raw === "rejected") return "rejected";
  if (raw === "withdrawn" || raw === "cancelled_early") return "withdrawn";
  return "accepted";
}

export function mapBookingRequest(b: BackendBookingDto): BookingRequest {
  const startAt = vnIso(b.lesson_date, b.start_time);
  const endAt = vnIso(b.lesson_date, b.end_time);
  return {
    id: String(b.id),
    version: "1",
    learnerId: String(b.learner.id),
    tutorId: String(b.tutor.profile_id),
    subjectId: b.subject,
    startAt,
    endAt,
    durationMinutes: Math.round(b.duration_hours * 60),
    meetingPlace: {
      point: { latitude: b.location_lat, longitude: b.location_lng },
      label: b.location_label,
    },
    note: b.note || undefined,
    rateSnapshotVnd: b.hourly_rate ?? b.hourly_rate_snapshot ?? 0,
    quotedVnd: b.total_fee,
    status: mapBookingStatus(b.status),
    rejectionReason: b.reject_reason ?? undefined,
    createdAt: b.created_at,
    canAccept: b.status === "pending",
    canReject: b.status === "pending",
    canWithdraw: b.status === "pending",
  };
}

export function mapSessionState(raw: string): SessionStatus {
  if (raw === "completed") return "completed";
  if (raw === "disputed_no_show") return "ended_for_absence";
  if (raw === "no_show") return "absence_confirmed";
  if (raw.startsWith("cancelled") || raw === "cancel_requested" || raw === "withdrawn") return "cancelled";
  return "confirmed";
}

export function mapSessionReview(r: NonNullable<BackendBookingDto["review"]>): Review {
  return {
    id: String(r.id),
    version: "1",
    sessionId: String(r.booking_id),
    learnerId: String(r.learner_id),
    tutorId: String(r.tutor_profile_id),
    stars: Math.min(5, Math.max(1, r.rating)) as Review["stars"],
    comment: r.comment || undefined,
    canAppeal: r.can_appeal,
    createdAt: r.created_at,
  };
}

export function mapSessionSummary(
  b: BackendBookingDto,
  viewerMode: ActiveMode,
): SessionSummary {
  const booking = mapBookingRequest(b);
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const toMs = (iso: string) => Date.parse(iso);
  const startMs = toMs(booking.startAt);
  const state = mapSessionState(b.status);
  const checkInOpensAt = shiftIsoMinutes(booking.startAt, -10);
  const checkOutOpensAt = shiftIsoMinutes(booking.endAt, 0);
  const checkOutClosesAt = shiftIsoMinutes(booking.endAt, 10);
  const active = b.status === "confirmed";
  const selfCheckedIn = Boolean(b.checked_in_at);
  const selfCheckedOut = Boolean(b.checked_out_at);
  const openForSelf =
    b.status !== "rejected" && b.status !== "withdrawn" && (active || (b.status === "completed" && !selfCheckedOut));
  const freeCancellationUntil = shiftIsoMinutes(booking.startAt, -5 * 60);
  const lateCancellation = nowMs > toMs(freeCancellationUntil);
  const hasCancellation = b.status === "cancel_requested" || b.status.startsWith("cancelled");
  const cancellation = hasCancellation && b.cancel_requested_by
    ? {
        id: String(b.id),
        version: "1",
        sessionId: String(b.id),
        actorMode: b.cancel_requested_by,
        late: b.status === "cancel_requested" || b.status.startsWith("cancelled_late"),
        reason: b.cancel_reason || undefined,
        requestedAt: b.cancel_requested_at ?? b.created_at,
        response: b.status === "cancelled_late_agreed"
          ? ("forgiven" as const)
          : b.status === "cancelled_late_denied"
            ? ("not_forgiven" as const)
            : undefined,
        canRespond: b.status === "cancel_requested" && b.cancel_requested_by !== viewerMode,
      }
    : undefined;
  const selfId = viewerMode === "learner" ? String(b.learner.id) : String(b.tutor.user_id);
  const otherId = viewerMode === "learner" ? String(b.tutor.user_id) : String(b.learner.id);
  const myStatus: SessionDisplayStatus = selfCheckedOut
    ? "completed"
    : openForSelf && nowMs >= startMs
      ? "in_progress"
      : openForSelf || state === "confirmed"
        ? "upcoming"
        : state;

  const selfAttendance: AttendanceRecord = {
    version: "1",
    sessionId: String(b.id),
    userId: selfId,
    status: selfCheckedOut ? "checked_out" : selfCheckedIn ? "checked_in" : "not_checked_in",
    checkedInAt: b.checked_in_at ?? undefined,
    checkedOutAt: b.checked_out_at ?? undefined,
  };
  const otherAttendance: AttendanceRecord = {
    version: "1",
    sessionId: String(b.id),
    userId: otherId,
    status: b.status === "completed" ? "checked_out" : "not_checked_in",
  };

  const waitingBase = b.checked_in_at && toMs(b.checked_in_at) > startMs
    ? b.checked_in_at
    : booking.startAt;
  const reportAfter = openForSelf && selfCheckedIn && !selfCheckedOut
    ? shiftIsoMinutes(waitingBase, 10)
    : undefined;
  const myAppeals = (b.my_appeals ?? []).map((a) => {
    const reason = mapBackendAppealReason(a.appeal_type, a.reporter_role ?? viewerMode);
    const reviewId = a.review_id ?? (reason === "incorrect_review" ? b.review?.id : undefined);
    return {
      id: String(a.id),
      reason,
      ...(reviewId ? { reviewId: String(reviewId) } : {}),
      status: a.status,
      decisionReason: a.admin_note ?? undefined,
      submittedAt: a.created_at,
    };
  });
  const activeAppealReasons = new Set(
    myAppeals
      .filter((a) => a.status === "pending" || a.status === "approved")
      .map((a) => a.reason),
  );
  const absenceReason: AppealType = viewerMode === "tutor" ? "learner_absent" : "tutor_absent";
  const canReportAbsence = Boolean(reportAfter && nowMs >= toMs(reportAfter) && !activeAppealReasons.has(absenceReason));
  const submitDeadlineAt = shiftIsoMinutes(booking.endAt, 24 * 60);
  const appealReasons: AppealType[] = [];
  if (openForSelf && !selfCheckedOut && nowMs >= toMs(checkInOpensAt) && nowMs <= toMs(submitDeadlineAt)) {
    const technical: AppealType[] = [selfCheckedIn ? "missed_check_out" : "missed_check_in", "gps_error"];
    for (const reason of technical) {
      if (!activeAppealReasons.has(reason)) appealReasons.push(reason);
    }
  }

  return {
    id: String(b.id),
    bookingId: String(b.id),
    version: "1",
    state: openForSelf && nowMs >= startMs ? "in_progress" : state,
    subjectName: b.subject,
    booking: {
      learnerId: booking.learnerId,
      tutorId: booking.tutorId,
      subjectId: booking.subjectId,
      startAt: booking.startAt,
      endAt: booking.endAt,
      durationMinutes: booking.durationMinutes,
      rateSnapshotVnd: booking.rateSnapshotVnd,
      quotedVnd: booking.quotedVnd,
      meetingPlace: booking.meetingPlace,
      note: booking.note,
    },
    participants: [
      { userId: String(b.learner.id), mode: "learner", displayName: b.learner.full_name },
      { userId: String(b.tutor.user_id), mode: "tutor", displayName: b.tutor.full_name, verified: b.tutor.is_verified },
    ],
    attendance: [selfAttendance, otherAttendance],
    myStatus,
    rejected: b.status === "rejected" || undefined,
    rejectReason: b.status === "rejected" ? (b.reject_reason ?? undefined) : undefined,
    cancellation,
    freeCancellationUntil,
    lateCancellation,
    myAppeals,
    serverNow: nowIso,
    checkInOpensAt,
    checkOutOpensAt,
    checkOutClosesAt,
    reportAfter,
    appealReasons,
    canAppeal: appealReasons.length > 0 || canReportAbsence || Boolean(viewerMode === "tutor" && b.review?.can_appeal),
    submitDeadlineAt,
    canReportAbsence,
    calendarSaved: b.calendar_saved,
    canCancel: active && !selfCheckedIn && nowMs <= toMs(checkOutClosesAt),
    canCheckIn: openForSelf && !selfCheckedIn && nowMs >= toMs(checkInOpensAt) && nowMs <= toMs(checkOutClosesAt),
    canCheckOut: openForSelf && selfCheckedIn && !selfCheckedOut && nowMs >= toMs(checkOutOpensAt) && nowMs <= toMs(checkOutClosesAt),
    review: b.review ? mapSessionReview(b.review) : undefined,
    reviewEligibility: viewerMode === "learner"
      ? b.is_reviewed
        ? { isReviewed: true, canReview: false, ...(b.review ? { reviewId: String(b.review.id) } : {}) }
        : { isReviewed: false, canReview: b.can_review }
      : undefined,
  };
}

export function mapLearnerLesson(b: BackendBookingDto): LearnerLesson {
  const base = mapBookingRequest(b);
  const summary = mapSessionSummary(b, "learner");
  const selfAtt = summary.attendance[0];
  const isWithdrawn = b.status === "withdrawn" ||
    (b.status === "cancelled_early" && (b.cancel_reason ?? "").startsWith("Học viên rút yêu cầu"));
  return {
    ...base,
    tutor: { displayName: b.tutor.full_name, verified: b.tutor.is_verified },
    subjectName: b.subject,
    session: b.status === "pending" || b.status === "rejected" || isWithdrawn
      ? undefined
      : {
          id: summary.id,
          state: summary.state,
          myStatus: summary.myStatus,
          cancelledBy: summary.cancellation?.actorMode,
          cancellationCanRespond: summary.cancellation?.canRespond,
          cancellationReason: summary.cancellation?.reason,
          closedAt: summary.closedAt,
          absentMode: summary.absentMode,
          checkInOpensAt: summary.checkInOpensAt,
          checkOutOpensAt: summary.checkOutOpensAt,
          checkOutClosesAt: summary.checkOutClosesAt,
          serverNow: summary.serverNow,
          myAppeals: summary.myAppeals,
          appealStatus: summary.myAppeals?.[0]?.status,
          canCheckIn: summary.canCheckIn,
          canCheckOut: summary.canCheckOut,
          canAppeal: summary.canAppeal,
          reviewEligibility: summary.reviewEligibility,
          attendance: selfAtt,
        },
  };
}

export function mapTeachingRequest(b: BackendBookingDto): TeachingRequest {
  const base = mapBookingRequest(b);
  return {
    ...base,
    learner: { displayName: b.learner.full_name },
    subjectName: b.subject,
  };
}

export function mapBackendAppealReason(appealType: string, reporterRole: ActiveMode): AppealType {
  if (appealType === "no_show") {
    return reporterRole === "learner" ? "tutor_absent" : "learner_absent";
  }
  if (appealType === "gps_error") return "gps_error";
  if (appealType === "missed_check_out") return "missed_check_out";
  if (appealType === "fake_review") return "incorrect_review";
  return "missed_check_in";
}

export function mapAppeal(a: BackendAppealDto): Appeal {
  const reason = mapBackendAppealReason(a.appeal_type, a.reporter_role);
  const base = {
    id: String(a.id),
    version: "1",
    sessionId: String(a.booking_id),
    reporterId: a.reporter_id ? String(a.reporter_id) : "",
    reporterMode: a.reporter_role,
    description: a.reason,
    evidence: (a.evidence_urls ?? []).slice(0, 5).map((url, i) => ({
      id: `ev-${a.id}-${i + 1}`,
      kind: "image" as const,
      authorizedUri: url,
    })) as unknown as Appeal["evidence"],
    status: a.status,
    submittedAt: a.created_at,
    decisionReason: a.admin_note ?? undefined,
  };
  return reason === "incorrect_review"
    ? { ...base, reason, reviewId: a.review_id ? String(a.review_id) : "" }
    : { ...base, reason };
}

export function mapVerification(t: BackendTutorDto): TutorVerification | null {
  if (!t.verification_status || t.verification_status === "none") return null;
  const status = t.verification_status as TutorVerification["status"];
  return {
    id: String(t.id),
    version: "1",
    tutorId: String(t.id),
    status,
    documents: t.verification_image_url
      ? [{ id: `card-${t.id}`, kind: "student_card", authorizedUri: t.verification_image_url }]
      : [],
    submittedAt: new Date().toISOString(),
    rejectionReason: t.verification_note ?? undefined,
  };
}

export function mapTutorReviews(t: BackendTutorDto): TutorReview[] {
  return (t.reviews ?? []).map((r) => ({
    id: String(r.id),
    version: "1",
    sessionId: "",
    learnerId: "",
    tutorId: String(t.id),
    stars: Math.min(5, Math.max(1, r.rating)) as TutorReview["stars"],
    comment: r.comment || undefined,
    createdAt: r.created_at,
    learnerName: r.learner_name,
  }));
}

export function mapConversation(
  currentUserId: string,
  partnerId: number,
  partnerName: string,
  partnerAvatar?: string | null,
  partnerVerified?: boolean,
  lastMessage?: string,
  lastMessageAt?: string | null,
  unreadCount = 0,
  viewerMode: ActiveMode = "learner",
  opts?: {
    lastSenderId?: number | null;
    tutorProfileId?: number | null;
    learnerReputation?: string | null;
    subjectName?: string | null;
    upcomingSession?: UpcomingSessionBanner | null;
  },
): Conversation {
  const repScore = opts?.learnerReputation
    ? parseFloat(opts.learnerReputation.replace(",", ".")) || 5
    : undefined;
  const selfParticipant: ConversationParticipant = { userId: currentUserId, displayName: "Bạn" };
  const isTutorViewer = viewerMode === "tutor";
  const partnerParticipant: ConversationParticipant = {
    userId: String(partnerId),
    displayName: partnerName,
    avatarUrl: partnerAvatar ?? undefined,
    // In Tutor mode, the counterparty is ALWAYS a Learner -> never expose Tutor verification badge or tutorId!
    verified: isTutorViewer ? false : partnerVerified,
    ...(!isTutorViewer && opts?.tutorProfileId ? { tutorId: String(opts.tutorProfileId) } : {}),
    ...(isTutorViewer && repScore !== undefined
      ? { learnerReputation: mapReputation(String(partnerId), "learner", repScore, currentVnMonth()) }
      : {}),
  };
  const participants: readonly [ConversationParticipant, ConversationParticipant] =
    viewerMode === "tutor" ? [partnerParticipant, selfParticipant] : [selfParticipant, partnerParticipant];
  return {
    id: String(partnerId),
    version: "1",
    participants,
    ...(opts?.subjectName ? { subjectName: opts.subjectName } : {}),
    ...(opts?.lastSenderId ? { lastSenderId: String(opts.lastSenderId) } : {}),
    lastMessageText: lastMessage || undefined,
    lastMessageAt: lastMessageAt ?? undefined,
    unreadCount,
    ...(opts?.upcomingSession ? { upcomingSession: opts.upcomingSession } : {}),
  };
}

export function mapMessage(conversationId: string, m: {
  id: number;
  sender_id: number;
  content: string;
  is_read?: boolean;
  created_at: string;
}): Message {
  return {
    id: String(m.id),
    version: "1",
    conversationId,
    senderId: String(m.sender_id),
    text: m.content,
    sentAt: m.created_at,
    status: m.is_read === false ? "sent" : "read",
  };
}

export interface BackendNotificationDto {
  id: number;
  notif_type: string;
  title: string;
  body: string;
  booking_id?: number | null;
  review_id?: number | null;
  appeal_id?: number | null;
  action_status?: string | null;
  action_result_text?: string | null;
  booking_subject?: string | null;
  booking_start_at?: string | null;
  booking_status?: string | null;
  cancel_requested_by?: ActiveMode | null;
  cancel_reason?: string | null;
  is_read: boolean;
  created_at: string;
}

export function mapNotification(
  userId: string,
  mode: ActiveMode,
  n: BackendNotificationDto,
): AppNotification {
  const base = {
    id: String(n.id),
    version: "1",
    recipientId: userId,
    mode,
    createdAt: n.created_at,
    title: n.title,
    body: n.body,
    ...(n.booking_subject ? { summary: n.booking_subject } : {}),
    ...(n.booking_start_at ? { startsAt: n.booking_start_at } : {}),
    ...(n.is_read ? { readStatus: "read" as const, readAt: n.created_at } : { readStatus: "unread" as const }),
  };
  if (n.appeal_id) {
    return {
      ...base,
      kind: "appeal",
      target: { appealId: String(n.appeal_id) },
      ...(n.booking_id ? { destination: { sessionId: String(n.booking_id) } } : {}),
    };
  }
  if (n.review_id && n.booking_id) {
    return {
      ...base,
      kind: "review",
      target: { reviewId: String(n.review_id), sessionId: String(n.booking_id) },
      destination: { sessionId: String(n.booking_id) },
    };
  }
  if (n.notif_type === "verification_resolved") {
    return {
      ...base,
      kind: "verification",
      target: { verificationId: String(n.id) },
      ...(mode === "tutor" ? { destination: "profile" as const } : {}),
    };
  }
  if (n.notif_type === "cancel_request" && n.booking_id) {
    const canRespond =
      n.action_status === "pending" && (!n.booking_status || n.booking_status === "cancel_requested");
    const response =
      n.action_status === "accepted" || n.booking_status === "cancelled_late_agreed"
        ? ("forgiven" as const)
        : n.action_status === "denied" || n.booking_status === "cancelled_late_denied"
          ? ("not_forgiven" as const)
          : undefined;
    return {
      ...base,
      kind: "cancellation",
      target: { cancellationId: String(n.booking_id), sessionId: String(n.booking_id) },
      destination: { sessionId: String(n.booking_id) },
      event: "cancelled",
      cancellation: {
        id: String(n.booking_id),
        version: "1",
        sessionId: String(n.booking_id),
        actorMode: n.cancel_requested_by ?? (mode === "learner" ? "tutor" : "learner"),
        late: true,
        reason: n.cancel_reason ?? undefined,
        requestedAt: n.created_at,
        canRespond,
        response,
      },
    };
  }
  if (n.notif_type === "cancel_resolved" && n.booking_id) {
    return {
      ...base,
      kind: "session",
      target: { sessionId: String(n.booking_id) },
      destination: { sessionId: String(n.booking_id) },
      event: "cancelled",
    };
  }
  if (n.notif_type === "booking_accepted" && n.booking_id) {
    return {
      ...base,
      kind: "session",
      target: { sessionId: String(n.booking_id) },
      destination: { sessionId: String(n.booking_id) },
      event: "accepted",
    };
  }
  if (n.notif_type === "booking_rejected") {
    return {
      ...base,
      kind: "booking",
      target: { bookingId: String(n.booking_id ?? n.id) },
      destination: "history",
      event: "rejected",
    };
  }
  if (n.notif_type === "booking_new") {
    return {
      ...base,
      kind: "booking",
      target: { bookingId: String(n.booking_id ?? n.id) },
      destination: mode === "tutor" ? "requests" : "result",
    };
  }
  return {
    ...base,
    kind: "booking",
    target: { bookingId: String(n.booking_id ?? n.id) },
    ...(n.booking_id ? { destination: { sessionId: String(n.booking_id) } } : {}),
  };
}
