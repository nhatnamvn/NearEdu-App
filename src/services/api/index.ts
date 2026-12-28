import type { ActiveMode } from "@/shared/navigation/types";
import type { Services } from "../createServices";
import type { OwnTutorProfile } from "../contracts";
import type {
  AppealType,
  AttendanceReminder,
  Conversation,
  LearnerLesson,
  ScheduleTab,
  SetReceivingInput,
  TutorProfile,
  TutorRecommendation,
  TutorSetupInput,
  UpdateTutorProfileInput,
} from "@/types/domain";
import { apiError, apiFetch, appendImageToFormData } from "./httpClient";
import {
  DEFAULT_SUBJECTS,
  addMinutesToTime,
  currentVnMonth,
  intervalsForDate,
  mapAccount,
  mapAppeal,
  mapAvailabilitySlots,
  mapBookingRequest,
  mapConversation,
  mapLearnerLesson,
  mapLearnerProfile,
  mapMessage,
  mapNotification,
  mapReputation,
  mapSessionReview,
  mapSessionSummary,
  mapTeachingRequest,
  mapTutorPublicProfile,
  mapTutorReviews,
  mapTutorSummary,
  mapVerification,
  slotsToBackendAvailability,
  splitSchoolMajor,
  splitVnIso,
  wrapPage,
  type BackendAppealDto,
  type BackendBookingDto,
  type BackendMeDto,
  type BackendNotificationDto,
  type BackendTutorDto,
} from "./mappers";
import { clearSessionTokens, getStoredUserId, saveSessionTokens } from "./tokenStore";

function mapAppealTypeToBackend(reason: AppealType): string {
  if (reason === "tutor_absent" || reason === "learner_absent") return "no_show";
  if (reason === "gps_error") return "gps_error";
  if (reason === "missed_check_out") return "missed_check_out";
  if (reason === "incorrect_review") return "fake_review";
  return "checkin_error";
}

function isSetReceiving(input: UpdateTutorProfileInput): input is SetReceivingInput {
  return "tutorId" in input && !("school" in input);
}

function isTutorSetup(input: UpdateTutorProfileInput): input is TutorSetupInput {
  return "area" in input && "slots" in input;
}

export function createApiServices(
  rawBaseUrl?: string,
  options?: { onMutation?: (operation: string) => void; getActiveMode?: () => ActiveMode },
): Services {
  const baseUrl = (rawBaseUrl ?? "").trim().replace(/\/+$/, "");
  if (!baseUrl) {
    throw new Error("Chưa cấu hình EXPO_PUBLIC_API_URL cho NearEdu. Vui lòng kiểm tra file .env.");
  }
  const emit = (operation: string) => {
    options?.onMutation?.(operation);
  };

  // Short-lived in-memory context for OTP challenge -> verify flow & tutor profile caching
  const challengePhone = new Map<string, { phone: string; purpose: "registration" | "password_reset"; mode: ActiveMode }>();
  let pendingRegSession: { token: string; userId: string } | null = null;
  let lastTutorAvailability = new Map<string, Record<string, { start: string; end: string }[]>>();
  const extraSubjectNames = new Set<string>();

  function rememberSubjects(names: readonly string[] | undefined) {
    (names ?? []).forEach((name) => {
      const clean = name?.trim();
      if (clean && !DEFAULT_SUBJECTS.some((s) => s.id.toLowerCase() === clean.toLowerCase())) {
        extraSubjectNames.add(clean);
      }
    });
  }

  function makeOtpWindow() {
    const now = Date.now();
    return {
      expiresAt: new Date(now + 5 * 60 * 1000).toISOString(),
      resendAt: new Date(now + 60 * 1000).toISOString(),
    };
  }

  async function fetchMe() {
    return apiFetch<BackendMeDto>(baseUrl, "/auth/me");
  }

  return {
    auth: {
      async login(input) {
        const res = await apiFetch<{ access_token: string; user: BackendMeDto }>(
          baseUrl,
          "/auth/login",
          { method: "POST", auth: false, body: { email: input.email.trim().toLowerCase(), password: input.password } },
        );
        if (!res.ok) return res;
        const userId = String(res.data.user.id);
        await saveSessionTokens(res.data.access_token, userId);
        return {
          ok: true,
          data: {
            userId,
            accessToken: res.data.access_token,
            activeMode: res.data.user.active_mode,
          },
        };
      },

      async register(input) {
        const initialMode: ActiveMode = input.initialMode ?? "learner";
        const res = await apiFetch<{
          access_token: string;
          user: BackendMeDto;
          otp_channel?: string;
          message?: string;
          dev_otp_preview?: string;
        }>(baseUrl, "/auth/register", {
          method: "POST",
          auth: false,
          body: {
            full_name: input.fullName.trim(),
            email: input.email.trim().toLowerCase(),
            phone: input.phone.trim(),
            password: input.password,
            initial_mode: initialMode,
          },
        });
        if (!res.ok) return res;
        if (res.data.otp_channel === "none") {
          return apiError(
            "UNKNOWN_ERROR",
            "Hiện chưa gửi được mã OTP tới email. Vui lòng thử lại sau ít phút.",
            true,
          );
        }
        const challengeId = `reg-${res.data.user.id}-${Date.now()}`;
        challengePhone.set(challengeId, { phone: input.phone.trim(), purpose: "registration", mode: initialMode });
        pendingRegSession = { token: res.data.access_token, userId: String(res.data.user.id) };
        return {
          ok: true,
          data: {
            id: challengeId,
            purpose: "registration",
            ...makeOtpWindow(),
          },
        };
      },

      async verifyOtp(input) {
        const ctx = challengePhone.get(input.challengeId);
        if (!ctx) {
          return apiError("INVALID_STATE", "Phiên xác thực OTP đã hết hạn. Vui lòng thử lại.");
        }
        if (ctx.purpose === "password_reset") {
          return {
            ok: true,
            data: { purpose: "password_reset", challengeId: input.challengeId, resetProof: input.otp },
          };
        }
        const res = await apiFetch<{ verified: boolean }>(baseUrl, "/auth/verify-otp", {
          method: "POST",
          auth: false,
          body: { phone: ctx.phone, code: input.otp, purpose: "verify_phone" },
        });
        if (!res.ok) return res;
        if (!pendingRegSession) {
          return apiError("UNAUTHORIZED", "Vui lòng đăng nhập bằng tài khoản vừa tạo.");
        }
        await saveSessionTokens(pendingRegSession.token, pendingRegSession.userId);
        const session = { userId: pendingRegSession.userId, accessToken: pendingRegSession.token };
        pendingRegSession = null;
        return {
          ok: true,
          data: { purpose: "registration", session, initialMode: ctx.mode },
        };
      },

      async resendOtp(input) {
        const ctx = challengePhone.get(input.challengeId);
        if (!ctx) {
          return apiError("INVALID_STATE", "Không tìm thấy phiên OTP. Vui lòng gửi lại.");
        }
        const res = await apiFetch<{ otp_channel?: string }>(baseUrl, "/auth/send-otp", {
          method: "POST",
          auth: false,
          body: {
            phone: ctx.phone,
            purpose: ctx.purpose === "password_reset" ? "reset_password" : "verify_phone",
          },
        });
        if (!res.ok) return res;
        if (res.data?.otp_channel === "none") {
          return apiError(
            "UNKNOWN_ERROR",
            "Hiện chưa gửi được mã OTP tới email. Vui lòng thử lại sau ít phút.",
            true,
          );
        }
        return {
          ok: true,
          data: { id: input.challengeId, purpose: ctx.purpose, ...makeOtpWindow() },
        };
      },

      async forgotPassword(input) {
        const phone = input.phone.trim();
        const res = await apiFetch<{ otp_channel?: string }>(baseUrl, "/auth/send-otp", {
          method: "POST",
          auth: false,
          body: { phone, purpose: "reset_password" },
        });
        if (!res.ok) return res;
        const challengeId = `reset-${Date.now()}`;
        challengePhone.set(challengeId, { phone, purpose: "password_reset", mode: "learner" });
        return { ok: true, data: { id: challengeId, purpose: "password_reset", ...makeOtpWindow() } };
      },

      async resetPassword(input) {
        const ctx = challengePhone.get(input.challengeId);
        if (!ctx) {
          return apiError("INVALID_STATE", "Phiên đặt lại mật khẩu không hợp lệ.");
        }
        const res = await apiFetch(baseUrl, "/auth/reset-password", {
          method: "POST",
          auth: false,
          body: { phone: ctx.phone, code: input.resetProof, new_password: input.newPassword },
        });
        if (!res.ok) return res;
        challengePhone.delete(input.challengeId);
        return { ok: true, data: undefined };
      },

      async getCurrentAccount() {
        const res = await fetchMe();
        if (!res.ok) return res;
        return { ok: true, data: mapAccount(res.data) };
      },

      async logout() {
        await apiFetch(baseUrl, "/auth/logout", { method: "POST" }).catch(() => undefined);
        await clearSessionTokens();
        pendingRegSession = null;
        return { ok: true, data: undefined };
      },

      async google() {
        return apiError(
          "UNKNOWN_ERROR",
          "Đăng nhập Google thật cần cấu hình OAuth & build lại APK. Hiện vui lòng đăng nhập bằng Email và mật khẩu.",
        );
      },
    },

    profile: {
      async getMyProfile() {
        const res = await fetchMe();
        if (!res.ok) return res;
        return { ok: true, data: mapLearnerProfile(res.data) };
      },

      async updateAccount(input) {
        if (input.fullName !== undefined) {
          const res = await apiFetch<{ user: BackendMeDto }>(baseUrl, "/auth/profile", {
            method: "PATCH",
            body: { full_name: input.fullName.trim() },
          });
          if (!res.ok) return res;
          if (!input.avatarUrl) return { ok: true, data: mapAccount(res.data.user) };
        }
        if (input.avatarUrl) {
          const form = new FormData();
          appendImageToFormData(form, "file", input.avatarUrl);
          const up = await apiFetch(baseUrl, "/auth/avatar", { method: "POST", formData: form });
          if (!up.ok) return up;
        }
        const me = await fetchMe();
        if (!me.ok) return me;
        return { ok: true, data: mapAccount(me.data) };
      },

      async getTutorProfile() {
        const res = await apiFetch<BackendTutorDto>(baseUrl, "/tutors/me");
        if (!res.ok) {
          if (res.error.code === "NOT_FOUND") return { ok: true, data: null };
          return res;
        }
        const t = res.data;
        rememberSubjects(t.subjects);
        lastTutorAvailability.set(String(t.id), t.availability ?? {});
        const { school, major } = splitSchoolMajor(t.school_major);
        const profile: OwnTutorProfile = {
          id: String(t.id),
          version: "1",
          userId: String(t.user_id),
          school,
          major,
          bio: t.bio,
          hourlyRateVnd: t.hourly_rate,
          subjectIds: t.subjects ?? [],
          areaId: `area-${t.id}`,
          teachingArea: {
            areaId: `area-${t.id}`,
            label: t.area_label,
            approximatePoint: { latitude: t.area_lat, longitude: t.area_lng },
          },
          accepting: t.is_accepting_classes,
          activatedAt: new Date().toISOString(),
          ratingAverage: t.rating_count > 0 ? t.rating_avg : null,
          ratingCount: t.rating_count,
          completedSessionCount: t.completed_lessons,
          tutorReputation: mapReputation(
            String(t.user_id),
            "tutor",
            t.tutor_reputation ?? 5,
            t.tutor_rep_month ?? currentVnMonth(),
          ),
        };
        return { ok: true, data: profile };
      },

      async saveTutorProfile(input) {
        if (isSetReceiving(input)) {
          const res = await apiFetch<{ is_accepting_classes: boolean }>(baseUrl, "/tutors/me/accepting", {
            method: "PATCH",
            body: { is_accepting_classes: input.accepting },
          });
          if (!res.ok) return res;
          const me = await apiFetch<BackendTutorDto>(baseUrl, "/tutors/me");
          if (!me.ok) return me;
          const { school, major } = splitSchoolMajor(me.data.school_major);
          return {
            ok: true,
            data: {
              id: String(me.data.id),
              version: "1",
              userId: String(me.data.user_id),
              school,
              major,
              bio: me.data.bio,
              hourlyRateVnd: me.data.hourly_rate,
              subjectIds: me.data.subjects ?? [],
              areaId: `area-${me.data.id}`,
              accepting: me.data.is_accepting_classes,
            } satisfies TutorProfile,
          };
        }

        const existingAvail = isTutorSetup(input)
          ? slotsToBackendAvailability(input.slots)
          : lastTutorAvailability.values().next().value ?? { T2: [{ start: "18:00", end: "20:00" }] };
        const area = isTutorSetup(input)
          ? input.area
          : { areaId: input.areaId, label: "Khu vực mặc định", approximatePoint: { latitude: 10.87, longitude: 106.803 } };

        const res = await apiFetch<{ tutor: BackendTutorDto }>(baseUrl, "/tutors/me", {
          method: "PUT",
          body: {
            school_major: input.major ? `${input.school} - ${input.major}` : input.school,
            bio: input.bio ?? "",
            hourly_rate: input.hourlyRateVnd,
            subjects: [...input.subjectIds],
            area_label: area.label,
            area_lat: area.approximatePoint.latitude,
            area_lng: area.approximatePoint.longitude,
            availability: existingAvail,
          },
        });
        if (!res.ok) return res;

        if (isTutorSetup(input) && input.photo?.localUri) {
          const uri = input.photo.localUri;
          const buildForm = () => {
            const form = new FormData();
            appendImageToFormData(form, "file", uri);
            return form;
          };
          const up = await apiFetch(baseUrl, "/tutors/me/verification", { method: "POST", formData: buildForm });
          if (!up.ok) return up;
        }

        const t = res.data.tutor;
        lastTutorAvailability.set(String(t.id), t.availability ?? {});
        const { school, major } = splitSchoolMajor(t.school_major);
        return {
          ok: true,
          data: {
            id: String(t.id),
            version: "1",
            userId: String(t.user_id),
            school,
            major,
            bio: t.bio,
            hourlyRateVnd: t.hourly_rate,
            subjectIds: t.subjects ?? [],
            areaId: `area-${t.id}`,
            teachingArea: area,
            accepting: t.is_accepting_classes,
            activatedAt: new Date().toISOString(),
          },
        };
      },

      async changePassword(input) {
        const res = await apiFetch<{ access_token: string }>(baseUrl, "/auth/change-password", {
          method: "POST",
          body: { current_password: input.currentPassword, new_password: input.newPassword },
        });
        if (!res.ok) return res;
        const uid = (await getStoredUserId()) ?? "";
        await saveSessionTokens(res.data.access_token, uid);
        return { ok: true, data: undefined };
      },
    },

    verification: {
      async getLatest() {
        const res = await apiFetch<BackendTutorDto>(baseUrl, "/tutors/me");
        if (!res.ok) {
          if (res.error.code === "NOT_FOUND") return { ok: true, data: null };
          return res;
        }
        return { ok: true, data: mapVerification(res.data) };
      },

      async submitVerification(input) {
        const uri = input.assetIds[0];
        if (!uri) return apiError("VALIDATION_ERROR", "Vui lòng chọn ảnh minh chứng.");
        const buildForm = () => {
          const form = new FormData();
          appendImageToFormData(form, "file", uri);
          return form;
        };
        const res = await apiFetch<{ verification_status: string; verification_image_url?: string }>(
          baseUrl,
          "/tutors/me/verification",
          { method: "POST", formData: buildForm },
        );
        if (!res.ok) return res;
        const me = await apiFetch<BackendTutorDto>(baseUrl, "/tutors/me");
        if (!me.ok) return me;
        const mapped = mapVerification(me.data);
        if (!mapped) return apiError("UNKNOWN_ERROR", "Không thể đọc trạng thái xác minh.");
        return { ok: true, data: mapped };
      },
    },

    subject: {
      async listSubjects() {
        const extras = [...extraSubjectNames].map((name) => ({
          id: name,
          name,
          category: { id: "other", name: "Khác" },
        }));
        return { ok: true, data: wrapPage([...DEFAULT_SUBJECTS, ...extras]) };
      },
    },

    discovery: {
      async searchTutors(filter) {
        const params = new URLSearchParams();
        params.set("lat", String(filter.center.latitude));
        params.set("lng", String(filter.center.longitude));
        params.set("radius_km", String(filter.radiusM / 1000));
        if (filter.verifiedOnly) params.set("verified_only", "true");
        if (filter.priceRange?.maxVnd) params.set("max_rate", String(filter.priceRange.maxVnd));
        if (filter.subjectIds.length === 1) params.set("subject", filter.subjectIds[0]);

        const res = await apiFetch<{ items: BackendTutorDto[] }>(baseUrl, `/tutors?${params.toString()}`);
        if (!res.ok) return res;

        let items = res.data.items.map(mapTutorSummary);
        if (filter.subjectIds.length > 1) {
          const wanted = new Set(filter.subjectIds.map((s) => s.toLowerCase()));
          items = items.filter((t) => t.subjects.some((s) => wanted.has(s.name.toLowerCase())));
        }
        if (filter.priceRange?.minVnd != null) {
          items = items.filter((t) => t.hourlyRateVnd >= filter.priceRange!.minVnd!);
        }
        if (filter.sort === "rating") items.sort((a, b) => (b.ratingAverage ?? 0) - (a.ratingAverage ?? 0));
        if (filter.sort === "price_asc") items.sort((a, b) => a.hourlyRateVnd - b.hourlyRateVnd);
        if (filter.sort === "price_desc") items.sort((a, b) => b.hourlyRateVnd - a.hourlyRateVnd);
        return { ok: true, data: wrapPage(items) };
      },

      async getTutorDetail(tutorId, center) {
        const q = center ? `?lat=${center.latitude}&lng=${center.longitude}` : "";
        const res = await apiFetch<BackendTutorDto>(baseUrl, `/tutors/${encodeURIComponent(tutorId)}${q}`);
        if (!res.ok) return res;
        lastTutorAvailability.set(String(res.data.id), res.data.availability ?? {});
        const uid = await getStoredUserId();
        return { ok: true, data: mapTutorPublicProfile(res.data, uid) };
      },

      async getRecommendations(filter) {
        const res = await apiFetch<{ items: (BackendTutorDto & { match_reasons?: string[] })[] }>(
          baseUrl,
          "/tutors/ai-match",
          {
            method: "POST",
            body: {
              query: filter.need ?? "",
              subject: filter.subjectIds[0],
              max_hourly_rate: filter.priceRange?.maxVnd,
              lat: filter.center.latitude,
              lng: filter.center.longitude,
              radius_km: filter.radiusM / 1000,
            },
          },
        );
        if (!res.ok) return res;
        const items: TutorRecommendation[] = res.data.items.map((t) => ({
          tutorId: String(t.id),
          tutor: mapTutorSummary(t),
          subjectId: t.subjects?.[0],
          reasons: (t.match_reasons ?? []).map((description) => ({ description })),
        }));
        return { ok: true, data: wrapPage(items) };
      },
    },

    availability: {
      async listWeekly(tutorId) {
        let avail = lastTutorAvailability.get(tutorId);
        if (!avail) {
          const res = await apiFetch<BackendTutorDto>(baseUrl, `/tutors/${encodeURIComponent(tutorId)}`);
          if (!res.ok) return res;
          avail = res.data.availability ?? {};
          lastTutorAvailability.set(tutorId, avail);
        }
        return {
          ok: true,
          data: { tutorId, version: "1", slots: mapAvailabilitySlots(tutorId, avail) },
        };
      },

      async saveWeekly(input) {
        const me = await apiFetch<BackendTutorDto>(baseUrl, "/tutors/me");
        if (!me.ok) return me;
        const availability = slotsToBackendAvailability(input.slots);
        const res = await apiFetch<{ tutor: BackendTutorDto }>(baseUrl, "/tutors/me", {
          method: "PUT",
          body: {
            school_major: me.data.school_major,
            bio: me.data.bio,
            hourly_rate: me.data.hourly_rate,
            subjects: me.data.subjects,
            area_label: me.data.area_label,
            area_lat: me.data.area_lat,
            area_lng: me.data.area_lng,
            availability,
          },
        });
        if (!res.ok) return res;
        const t = res.data.tutor;
        lastTutorAvailability.set(String(t.id), t.availability ?? {});
        return {
          ok: true,
          data: { tutorId: String(t.id), version: "1", slots: mapAvailabilitySlots(String(t.id), t.availability ?? {}) },
        };
      },

      async getAvailableDate(input) {
        let avail = lastTutorAvailability.get(input.tutorId);
        if (!avail) {
          const res = await apiFetch<BackendTutorDto>(baseUrl, `/tutors/${encodeURIComponent(input.tutorId)}`);
          if (!res.ok) return res;
          avail = res.data.availability ?? {};
          lastTutorAvailability.set(input.tutorId, avail);
        }
        return { ok: true, data: intervalsForDate(input.date, avail) };
      },
    },

    booking: {
      async createBooking(input) {
        const { date, time: startTime } = splitVnIso(input.startAt);
        const endTime = addMinutesToTime(startTime, input.durationMinutes);
        const res = await apiFetch<{ booking: BackendBookingDto }>(baseUrl, "/bookings", {
          method: "POST",
          body: {
            tutor_profile_id: Number(input.tutorId),
            subject: input.subjectId,
            lesson_date: date,
            start_time: startTime,
            end_time: endTime,
            location_label: input.meetingPlace.label,
            location_lat: input.meetingPlace.point.latitude,
            location_lng: input.meetingPlace.point.longitude,
            note: input.note ?? "",
          },
        });
        if (!res.ok) return res;
        return { ok: true, data: mapBookingRequest(res.data.booking) };
      },

      async getMyBookings(params) {
        const tab: ScheduleTab = params?.schedule ?? (params?.status === "pending" ? "pending" : "upcoming");
        const [activeRes, pRes, uRes, hRes] = await Promise.all([
          apiFetch<{ items: BackendBookingDto[] }>(baseUrl, `/bookings?role=learner&tab=${tab}`),
          apiFetch<{ total: number }>(baseUrl, "/bookings?role=learner&tab=pending"),
          apiFetch<{ total: number }>(baseUrl, "/bookings?role=learner&tab=upcoming"),
          apiFetch<{ total: number }>(baseUrl, "/bookings?role=learner&tab=history"),
        ]);
        if (!activeRes.ok) return activeRes;
        const uid = (await getStoredUserId()) ?? "";
        const items: LearnerLesson[] = activeRes.data.items.map(mapLearnerLesson);
        if (params?.schedule) {
          return {
            ok: true,
            data: {
              ...wrapPage(items),
              learnerId: uid,
              counts: {
                pending: pRes.ok ? pRes.data.total : 0,
                upcoming: uRes.ok ? uRes.data.total : 0,
                history: hRes.ok ? hRes.data.total : 0,
              },
            },
          };
        }
        return { ok: true, data: wrapPage(activeRes.data.items.map(mapBookingRequest)) };
      },

      async getIncomingRequests() {
        const [pendingRes, tutorRes] = await Promise.all([
          apiFetch<{ items: BackendBookingDto[]; total: number }>(baseUrl, "/bookings?role=tutor&tab=pending"),
          apiFetch<BackendTutorDto>(baseUrl, "/tutors/me"),
        ]);
        if (!pendingRes.ok) return pendingRes;
        if (!tutorRes.ok) return tutorRes;
        return {
          ok: true,
          data: {
            ...wrapPage(pendingRes.data.items.map(mapTeachingRequest)),
            tutorId: String(tutorRes.data.id),
            ownerId: String(tutorRes.data.user_id),
            profileVersion: "1",
            accepting: tutorRes.data.is_accepting_classes,
            restricted: (tutorRes.data.tutor_reputation ?? 5) <= 0,
            counts: { pending: pendingRes.data.total, taught: tutorRes.data.completed_lessons },
          },
        };
      },

      async getBookingDetail(bookingId) {
        const res = await apiFetch<BackendBookingDto>(baseUrl, `/bookings/${encodeURIComponent(bookingId)}`);
        if (!res.ok) return res;
        return { ok: true, data: mapBookingRequest(res.data) };
      },

      async acceptBooking(input) {
        const res = await apiFetch<{ booking: BackendBookingDto }>(
          baseUrl,
          `/bookings/${encodeURIComponent(input.bookingId)}/accept`,
          { method: "POST" },
        );
        if (!res.ok) return res;
        const booking = mapBookingRequest(res.data.booking);
        emit("booking.accept");
        return {
          ok: true,
          data: {
            booking: { ...booking, status: "accepted" as const },
            session: { id: booking.id, bookingId: booking.id, version: "1", state: "confirmed" },
          },
        };
      },

      async rejectBooking(input) {
        const res = await apiFetch<{ booking: BackendBookingDto }>(
          baseUrl,
          `/bookings/${encodeURIComponent(input.bookingId)}/reject`,
          { method: "POST", body: { reason: input.reason.trim() } },
        );
        if (!res.ok) return res;
        emit("booking.reject");
        return { ok: true, data: mapBookingRequest(res.data.booking) };
      },

      async withdrawBooking(input) {
        const res = await apiFetch<{ booking: BackendBookingDto }>(
          baseUrl,
          `/bookings/${encodeURIComponent(input.bookingId)}/cancel-request`,
          { method: "POST", body: { reason: "Học viên rút yêu cầu đặt lịch" } },
        );
        if (!res.ok) return res;
        emit("booking.withdraw");
        return { ok: true, data: mapBookingRequest(res.data.booking) };
      },
    },

    session: {
      async getMySessions(params) {
        const tab = params.group === "history" ? "history" : "upcoming";
        const res = await apiFetch<{ items: BackendBookingDto[]; total: number }>(
          baseUrl,
          `/bookings?role=${params.mode}&tab=${tab}`,
        );
        if (!res.ok) return res;
        const uid = (await getStoredUserId()) ?? "";
        return {
          ok: true,
          data: {
            ...wrapPage(res.data.items.map((b) => mapSessionSummary(b, params.mode))),
            ownerId: uid,
            upcomingCount: tab === "upcoming" ? res.data.total : undefined,
          },
        };
      },

      async getSessionDetail(sessionId, expectedMode) {
        const res = await apiFetch<BackendBookingDto>(baseUrl, `/bookings/${encodeURIComponent(sessionId)}`);
        if (!res.ok) return res;
        const uid = await getStoredUserId();
        const mode: ActiveMode = expectedMode ?? (uid === String(res.data.tutor.user_id) ? "tutor" : "learner");
        return { ok: true, data: mapSessionSummary(res.data, mode) };
      },

      async cancelSession(input) {
        const res = await apiFetch<{ booking: BackendBookingDto }>(
          baseUrl,
          `/bookings/${encodeURIComponent(input.sessionId)}/cancel-request`,
          { method: "POST", body: { reason: input.reason ?? "" } },
        );
        if (!res.ok) return res;
        emit("session.cancel");
        return { ok: true, data: mapSessionSummary(res.data.booking, input.expectedMode ?? "learner") };
      },

      async respondToCancellation(input) {
        const decision = input.response === "forgiven" ? "accept_sympathy" : "deny_sympathy";
        const res = await apiFetch(
          baseUrl,
          `/bookings/${encodeURIComponent(input.cancellationId)}/cancel-decision`,
          { method: "POST", body: { decision } },
        );
        if (!res.ok) return res;
        emit("session.respondCancellation");
        return {
          ok: true,
          data: {
            id: input.cancellationId,
            version: "1",
            sessionId: input.cancellationId,
            actorMode: input.expectedMode === "learner" ? "tutor" : "learner",
            requestedAt: new Date().toISOString(),
            response: input.response,
            respondedAt: new Date().toISOString(),
            canRespond: false,
          },
        };
      },

      async markCalendarSaved(sessionId) {
        const res = await apiFetch(baseUrl, `/bookings/${encodeURIComponent(sessionId)}/calendar`, {
          method: "POST",
          body: {},
        });
        if (!res.ok) return res;
        return { ok: true, data: undefined };
      },
    },

    attendance: {
      async checkIn(input) {
        const res = await apiFetch<{ distance_m: number; booking: BackendBookingDto }>(
          baseUrl,
          `/bookings/${encodeURIComponent(input.sessionId)}/check-in`,
          { method: "POST", body: { lat: input.position.latitude, lng: input.position.longitude } },
        );
        if (!res.ok) return res;
        emit("attendance.checkIn");
        const uid = (await getStoredUserId()) ?? "";
        return {
          ok: true,
          data: {
            record: {
              version: "1",
              sessionId: input.sessionId,
              userId: uid,
              status: "checked_in",
              checkedInAt: res.data.booking.checked_in_at ?? new Date().toISOString(),
            },
            distanceM: res.data.distance_m,
            canCheckIn: false,
            canCheckOut: false,
          },
        };
      },

      async checkOut(input) {
        const res = await apiFetch<{ distance_m: number; booking: BackendBookingDto }>(
          baseUrl,
          `/bookings/${encodeURIComponent(input.sessionId)}/check-out`,
          { method: "POST", body: { lat: input.position.latitude, lng: input.position.longitude } },
        );
        if (!res.ok) return res;
        emit("attendance.checkOut");
        const uid = (await getStoredUserId()) ?? "";
        return {
          ok: true,
          data: {
            record: {
              version: "1",
              sessionId: input.sessionId,
              userId: uid,
              status: "checked_out",
              checkedInAt: res.data.booking.checked_in_at ?? undefined,
              checkedOutAt: res.data.booking.checked_out_at ?? new Date().toISOString(),
            },
            distanceM: res.data.distance_m,
            canCheckIn: false,
            canCheckOut: false,
            showCompletion: true,
          },
        };
      },
    },

    reputation: {
      async getMyReputation(mode) {
        const res = await fetchMe();
        if (!res.ok) return res;
        const uid = String(res.data.id);
        if (mode === "tutor" && res.data.tutor_summary) {
          return {
            ok: true,
            data: mapReputation(uid, mode, res.data.tutor_summary.tutor_reputation, res.data.tutor_summary.tutor_rep_month),
          };
        }
        return {
          ok: true,
          data: mapReputation(uid, mode, res.data.learner_reputation, res.data.learner_rep_month),
        };
      },
    },

    review: {
      async getReviewEligibility(sessionId) {
        const res = await apiFetch<BackendBookingDto>(baseUrl, `/bookings/${encodeURIComponent(sessionId)}`);
        if (!res.ok) return res;
        if (res.data.is_reviewed) return { ok: true, data: { isReviewed: true, canReview: false } };
        return { ok: true, data: { isReviewed: false, canReview: res.data.can_review } };
      },

      async createReview(input) {
        const res = await apiFetch<{ review: { id: number; rating: number; comment: string } }>(
          baseUrl,
          `/bookings/${encodeURIComponent(input.sessionId)}/reviews`,
          { method: "POST", body: { rating: input.stars, chips: [], comment: input.comment ?? "" } },
        );
        if (!res.ok) return res;
        const uid = (await getStoredUserId()) ?? "";
        return {
          ok: true,
          data: {
            review: {
              id: String(res.data.review.id),
              version: "1",
              sessionId: input.sessionId,
              learnerId: uid,
              tutorId: "",
              stars: input.stars,
              comment: res.data.review.comment || undefined,
              createdAt: new Date().toISOString(),
            },
            summary: { ratingAverage: input.stars, ratingCount: 1 },
          },
        };
      },

      async getReview(reviewId) {
        const res = await apiFetch<NonNullable<BackendBookingDto["review"]>>(
          baseUrl,
          `/bookings/reviews/${encodeURIComponent(reviewId)}`,
        );
        if (!res.ok) return res;
        return { ok: true, data: mapSessionReview(res.data) };
      },

      async listTutorReviews(tutorId) {
        const res = await apiFetch<BackendTutorDto>(baseUrl, `/tutors/${encodeURIComponent(tutorId)}`);
        if (!res.ok) return res;
        return { ok: true, data: wrapPage(mapTutorReviews(res.data)) };
      },
    },

    appeal: {
      async createAppeal(input) {
        const buildForm = () => {
          const form = new FormData();
          form.append("booking_id", input.sessionId);
          form.append("appeal_type", mapAppealTypeToBackend(input.reason));
          form.append("reason", input.description.trim());
          (input.images ?? []).forEach((img, idx) => {
            appendImageToFormData(form, "files", img.localUri, idx);
          });
          return form;
        };
        const res = await apiFetch<{ appeal: BackendAppealDto }>(baseUrl, "/appeals", {
          method: "POST",
          formData: buildForm,
        });
        if (!res.ok) return res;
        emit("appeal.create");
        return {
          ok: true,
          data: {
            appeal: mapAppeal(res.data.appeal),
            session: {
              id: input.sessionId,
              bookingId: input.sessionId,
              version: "1",
              state: input.reason === "tutor_absent" || input.reason === "learner_absent"
                ? "ended_for_absence"
                : "in_progress",
            },
          },
        };
      },

      async getAppealDetail(appealId) {
        const [res, uid] = await Promise.all([
          apiFetch<{ items: BackendAppealDto[] }>(baseUrl, "/appeals/mine"),
          getStoredUserId(),
        ]);
        if (!res.ok) return res;
        const found = res.data.items.find((a) => String(a.id) === appealId);
        if (!found) return apiError("NOT_FOUND", "Không tìm thấy kháng cáo.");
        const appeal = mapAppeal(found);
        if (!appeal.reporterId && uid) appeal.reporterId = uid;
        return {
          ok: true,
          data: {
            appeal,
            session: { id: String(found.booking_id), bookingId: String(found.booking_id), version: "1", state: "in_progress" },
          },
        };
      },
    },

    chat: {
      async resolve(target) {
        const uid = (await getStoredUserId()) ?? "";
        const viewerMode: ActiveMode = options?.getActiveMode?.() ?? "learner";
        if ("tutorId" in target) {
          const [tRes, threadsRes] = await Promise.all([
            apiFetch<BackendTutorDto>(baseUrl, `/tutors/${encodeURIComponent(target.tutorId)}`),
            apiFetch<{ items: { partner_id: number; last_message?: string; last_message_at?: string | null; last_sender_id?: number | null; unread_count?: number }[] }>(baseUrl, "/chat/threads?role=learner"),
          ]);
          if (!tRes.ok) return tRes;
          const existing = threadsRes.ok
            ? threadsRes.data.items.find((t) => t.partner_id === tRes.data.user_id)
            : undefined;
          const conv = mapConversation(
            uid,
            tRes.data.user_id,
            tRes.data.full_name,
            tRes.data.avatar_url,
            tRes.data.is_verified,
            existing?.last_message,
            existing?.last_message_at,
            existing?.unread_count ?? 0,
            "learner",
            { tutorProfileId: tRes.data.id, lastSenderId: existing?.last_sender_id },
          );
          return {
            ok: true,
            data: { context: { participants: conv.participants }, matches: existing ? [conv] : [] },
          };
        }
        const bRes = await apiFetch<BackendBookingDto>(baseUrl, `/bookings/${encodeURIComponent(target.bookingId)}`);
        if (!bRes.ok) return bRes;
        const asTutor = bRes.data.viewer_role === "tutor" || viewerMode === "tutor";
        const partnerId = asTutor ? bRes.data.learner.id : bRes.data.tutor.user_id;
        const partnerName = asTutor ? bRes.data.learner.full_name : bRes.data.tutor.full_name;
        const conv = mapConversation(
          uid,
          partnerId,
          partnerName,
          undefined,
          asTutor ? undefined : bRes.data.tutor.is_verified,
          undefined,
          undefined,
          0,
          asTutor ? "tutor" : "learner",
          {
            tutorProfileId: asTutor ? undefined : bRes.data.tutor.profile_id,
            learnerReputation: asTutor ? bRes.data.learner.reputation_display : undefined,
            subjectName: bRes.data.subject,
          },
        );
        return {
          ok: true,
          data: { context: { participants: conv.participants, subjectName: bRes.data.subject }, matches: [conv] },
        };
      },

      async listSaved(params) {
        const search = new URLSearchParams({ role: params.mode });
        if (params.query?.trim()) search.set("q", params.query.trim());
        const res = await apiFetch<{
          items: {
            partner_id: number;
            partner_name: string;
            partner_avatar_url?: string | null;
            partner_is_verified: boolean;
            partner_learner_reputation_display?: string | null;
            last_message: string;
            last_sender_id?: number | null;
            last_message_at?: string | null;
            unread_count: number;
          }[];
        }>(baseUrl, `/chat/threads?${search.toString()}`);
        if (!res.ok) return res;
        const uid = (await getStoredUserId()) ?? "";
        const items: Conversation[] = res.data.items.map((t) =>
          mapConversation(
            uid,
            t.partner_id,
            t.partner_name,
            t.partner_avatar_url,
            t.partner_is_verified,
            t.last_message,
            t.last_message_at,
            t.unread_count,
            params.mode,
            {
              lastSenderId: t.last_sender_id,
              learnerReputation: t.partner_learner_reputation_display,
            },
          ),
        );
        const totalUnread = items.reduce((sum, item) => sum + item.unreadCount, 0);
        return { ok: true, data: { ...wrapPage(items), totalUnread } };
      },

      async getConversation(conversationId, mode) {
        const uid = (await getStoredUserId()) ?? "";
        const res = await apiFetch<{
          partner: {
            id: number;
            full_name: string;
            avatar_url?: string | null;
            is_verified?: boolean;
            tutor_profile_id?: number | null;
            learner_reputation_display?: string | null;
          };
          upcoming_booking?: {
            booking_id: number;
            subject: string;
            start_at?: string;
            end_at?: string;
            learner_id?: number;
            tutor_profile_id?: number;
            location_label?: string;
          } | null;
        }>(baseUrl, `/chat/threads/${encodeURIComponent(conversationId)}/messages?role=${encodeURIComponent(mode)}`);
        if (!res.ok) return res;
        const ub = res.data.upcoming_booking;
        const upcomingSession =
          ub && ub.start_at && ub.end_at
            ? {
                sessionId: String(ub.booking_id),
                mode: (ub.learner_id === Number(uid) ? "learner" : "tutor") as ActiveMode,
                learnerId: String(ub.learner_id ?? ""),
                tutorId: String(ub.tutor_profile_id ?? ""),
                subjectId: ub.subject,
                state: "confirmed" as const,
                startAt: ub.start_at,
                endAt: ub.end_at,
                locationLabel: ub.location_label,
              }
            : null;
        return {
          ok: true,
          data: mapConversation(
            uid,
            res.data.partner.id,
            res.data.partner.full_name,
            res.data.partner.avatar_url,
            res.data.partner.is_verified,
            undefined,
            undefined,
            0,
            mode,
            {
              tutorProfileId: res.data.partner.tutor_profile_id,
              learnerReputation: res.data.partner.learner_reputation_display,
              upcomingSession,
            },
          ),
        };
      },

      async listMessages(conversationId, params) {
        type RawMsg = { id: number; sender_id: number; content: string; is_read?: boolean; created_at: string };
        const viewerMode: ActiveMode = options?.getActiveMode?.() ?? "learner";
        const res = await apiFetch<{
          messages?: RawMsg[];
          items?: RawMsg[];
        }>(baseUrl, `/chat/threads/${encodeURIComponent(conversationId)}/messages?role=${encodeURIComponent(viewerMode)}`);
        if (!res.ok) return res;
        const raw = res.data.messages ?? res.data.items ?? [];
        const mapped = raw.map((m) => mapMessage(conversationId, m));
        if (params?.newestFirst) mapped.reverse();
        return { ok: true, data: wrapPage(mapped) };
      },

      async sendText(input) {
        let partnerId = input.conversationId;
        if (!partnerId && input.target) {
          if ("tutorId" in input.target) {
            const tRes = await apiFetch<BackendTutorDto>(baseUrl, `/tutors/${encodeURIComponent(input.target.tutorId)}`);
            if (!tRes.ok) return tRes;
            partnerId = String(tRes.data.user_id);
          } else {
            const bRes = await apiFetch<BackendBookingDto>(baseUrl, `/bookings/${encodeURIComponent(input.target.bookingId)}`);
            if (!bRes.ok) return bRes;
            partnerId = String(bRes.data.viewer_role === "tutor" ? bRes.data.learner.id : bRes.data.tutor.user_id);
          }
        }
        type RawMsg = { id: number; sender_id: number; content: string; is_read?: boolean; created_at: string };
        const viewerMode: ActiveMode = options?.getActiveMode?.() ?? "learner";
        const res = await apiFetch<RawMsg & { message?: RawMsg }>(
          baseUrl,
          `/chat/threads/${encodeURIComponent(partnerId ?? "")}/messages`,
          {
            method: "POST",
            body: { content: input.text.trim(), sender_role: viewerMode },
          },
        );
        if (!res.ok) return res;
        const raw = res.data.message ?? res.data;
        return { ok: true, data: mapMessage(partnerId ?? "", raw) };
      },

      async markRead(input) {
        const uid = (await getStoredUserId()) ?? "";
        const viewerMode: ActiveMode = options?.getActiveMode?.() ?? "learner";
        return { ok: true, data: mapConversation(uid, Number(input.conversationId), "", undefined, undefined, undefined, undefined, 0, viewerMode) };
      },
    },

    notification: {
      async listNotifications(params) {
        const res = await apiFetch<{
          items: BackendNotificationDto[];
        }>(baseUrl, `/notifications?role=${params.mode}`);
        if (!res.ok) return res;
        const uid = (await getStoredUserId()) ?? "";
        let items = res.data.items.map((n) => mapNotification(uid, params.mode, n));
        if (params.readStatus) {
          items = items.filter((n) => n.readStatus === params.readStatus);
        }
        return { ok: true, data: wrapPage(items) };
      },

      async getUnreadCount(mode) {
        const res = await apiFetch<{ unread_count: number }>(baseUrl, `/notifications?role=${mode}`);
        if (!res.ok) return res;
        return { ok: true, data: res.data.unread_count };
      },

      async markRead(input) {
        const res = await apiFetch<BackendNotificationDto>(
          baseUrl,
          `/notifications/${encodeURIComponent(input.notificationId)}/read`,
          { method: "POST" },
        );
        if (!res.ok) return res;
        const uid = (await getStoredUserId()) ?? "";
        return { ok: true, data: mapNotification(uid, input.mode, res.data) };
      },

      async markAllRead(input) {
        const res = await apiFetch(baseUrl, `/notifications/read-all?role=${input.mode}`, { method: "POST" });
        if (!res.ok) return res;
        return { ok: true, data: { version: "1", mode: input.mode, unreadCount: 0 } };
      },
    },

    settings: {
      async getSettings() {
        const me = await fetchMe();
        if (!me.ok) return me;
        return {
          ok: true,
          data: {
            userId: String(me.data.id),
            version: "1",
            reminders: { remindersEnabled: me.data.notifications_enabled },
          },
        };
      },

      async getReminderPlan() {
        const me = await fetchMe();
        if (!me.ok) return me;
        const owner = String(me.data.id);
        const settings = {
          userId: owner,
          version: "1",
          reminders: { remindersEnabled: me.data.notifications_enabled },
        };
        if (!me.data.notifications_enabled) {
          return { ok: true, data: { complete: true, settings, reminders: [] } };
        }
        const [learnerRes, tutorRes] = await Promise.all([
          apiFetch<{ items: BackendBookingDto[]; total: number }>(baseUrl, "/bookings?role=learner&tab=upcoming"),
          apiFetch<{ items: BackendBookingDto[]; total: number }>(baseUrl, "/bookings?role=tutor&tab=upcoming"),
        ]);
        if (!learnerRes.ok) return learnerRes;
        if (!tutorRes.ok) return tutorRes;

        const seen = new Set<string>();
        const reminders: AttendanceReminder[] = [];
        const add = (r: AttendanceReminder) => {
          const k = `${r.mode}|${r.sessionId}|${r.kind}|${r.at}`;
          if (seen.has(k)) return;
          seen.add(k);
          reminders.push(r);
        };

        for (const [mode, list] of [
          ["learner", learnerRes.data.items],
          ["tutor", tutorRes.data.items],
        ] as const) {
          for (const b of list) {
            const s = mapSessionSummary(b, mode);
            const self = s.attendance.find((a) => a.userId === owner);
            if (
              s.closedAt ||
              s.absentMode ||
              s.cancellation ||
              (s.state !== "confirmed" && s.state !== "in_progress") ||
              !self ||
              self.checkedOutAt
            ) {
              continue;
            }
            if (!self.checkedInAt && s.checkInOpensAt) {
              add({
                userId: owner,
                mode,
                sessionId: s.id,
                subjectName: s.subjectName,
                kind: "check-in",
                at: s.checkInOpensAt,
              });
            }
            if (s.checkOutOpensAt) {
              add({
                userId: owner,
                mode,
                sessionId: s.id,
                subjectName: s.subjectName,
                kind: "check-out",
                at: s.checkOutOpensAt,
              });
            }
          }
        }
        return { ok: true, data: { complete: true, settings, reminders } };
      },

      async updateReminders(input) {
        const res = await apiFetch<{ user: BackendMeDto }>(baseUrl, "/auth/profile", {
          method: "PATCH",
          body: { notifications_enabled: input.remindersEnabled },
        });
        if (!res.ok) return res;
        return {
          ok: true,
          data: {
            userId: String(res.data.user.id),
            version: "1",
            reminders: { remindersEnabled: res.data.user.notifications_enabled },
          },
        };
      },
    },
  };
}
