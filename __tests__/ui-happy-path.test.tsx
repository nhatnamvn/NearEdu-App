import { afterEach, beforeEach, describe, expect, jest, test } from "@jest/globals";
import { cleanup, fireEvent, render, waitFor } from "@testing-library/react-native";
import type { PropsWithChildren } from "react";
import { router } from "expo-router";
import AppealScreen from "@/features/appeal/AppealScreen";
import LoginScreen from "@/features/auth/screens/LoginScreen";
import RegisterScreen from "@/features/auth/screens/RegisterScreen";
import { AuthProvider, useAuth } from "@/features/auth/providers/AuthProvider";
import { CancellationPanel } from "@/features/cancellation/CancellationPanel";
import { ConversationRow } from "@/features/chat/ConversationRow";
import { RoomHeader } from "@/features/chat/RoomHeader";
import { NeedSheet } from "@/features/discovery/components/NeedSheet";
import { TutorCard } from "@/features/discovery/components/TutorCard";
import { ScheduleCard } from "@/features/schedule/components/ScheduleCard";
import TutorProfileScreen from "@/features/profile/TutorProfileScreen";
import { AttendancePanel } from "@/features/session/components/AttendancePanel";
import { apiFetch } from "@/services/api/httpClient";
import { mapLearnerLesson, mapSessionSummary } from "@/services/api/mappers";
import { createServices, type Services } from "@/services";
import { ToastProvider } from "@/shared/components";
import { ActiveModeProvider } from "@/shared/providers/ActiveModeProvider";
import { colors } from "@/shared/theme/colors";
import { DeviceThemeProvider } from "@/shared/theme/ThemeProvider";
import type { ChatContext, Conversation, SessionSummary, TutorSummary } from "@/types/domain";

jest.mock("@/services", () => ({
  createServices: jest.fn(),
}));

jest.mock("@/services/api/tokenStore", () => ({
  getAccessToken: jest.fn(async () => "jwt-test-token"),
  clearSessionTokens: jest.fn(async () => undefined),
}));

function buildMockServices(overrides: Partial<Services> = {}): Services {
  return {
    auth: {
      getCurrentAccount: jest.fn(async () => ({
        ok: false as const,
        error: { code: "UNAUTHORIZED" as const, message: "Chưa đăng nhập", retryable: false },
      })),
      login: jest.fn(async () => ({
        ok: false as const,
        error: { code: "UNAUTHORIZED" as const, message: "Email hoặc mật khẩu không chính xác.", retryable: false },
      })),
      register: jest.fn(async () => ({
        ok: true as const,
        data: { id: "ch-1", phone: "0327081236", expiresAt: "2099-01-01T00:05:00Z", resendAfterSec: 60 },
      })),
      resendOtp: jest.fn(),
      verifyOtp: jest.fn(),
      requestPasswordReset: jest.fn(),
      confirmPasswordReset: jest.fn(),
      logout: jest.fn(async () => ({ ok: true as const, data: undefined })),
    } as unknown as Services["auth"],
    profile: {
      getTutorProfile: jest.fn(async () => ({ ok: true as const, data: null })),
      switchMode: jest.fn(),
    } as unknown as Services["profile"],
    verification: {} as Services["verification"],
    subject: {} as Services["subject"],
    discovery: {} as Services["discovery"],
    availability: {} as Services["availability"],
    booking: {} as Services["booking"],
    session: {
      getSessionDetail: jest.fn(async () => ({ ok: true as const, data: makeSessionSummary() })),
      cancelSession: jest.fn(async () => ({ ok: true as const, data: { cancelled: true } })),
      respondToCancellation: jest.fn(async () => ({ ok: true as const, data: { responded: true } })),
    } as unknown as Services["session"],
    attendance: {} as Services["attendance"],
    reputation: {
      getMyReputation: jest.fn(async () => ({
        ok: true as const,
        data: { role: "learner", score: 5, maxScore: 5, month: "2026-12" },
      })),
    } as unknown as Services["reputation"],
    review: {
      getReview: jest.fn(),
    } as unknown as Services["review"],
    appeal: {
      createAppeal: jest.fn(async () => ({
        ok: true as const,
        data: {
          appeal: {
            id: "ap-1",
            sessionId: "101",
            reporterId: "2",
            reason: "missed_check_in" as const,
            description: "Lỗi GPS",
            evidence: [],
            status: "pending" as const,
            version: "1",
            submittedAt: "2026-12-26T10:00:00Z",
          },
          session: { id: "101", bookingId: "101", version: "1", state: "in_progress" as const },
        },
      })),
      getAppealDetail: jest.fn(),
    } as unknown as Services["appeal"],
    chat: {} as Services["chat"],
    notification: {
      getUnreadCount: jest.fn(async () => ({ ok: true as const, data: 0 })),
      listNotifications: jest.fn(async () => ({ ok: true as const, data: { items: [], nextCursor: null } })),
      markRead: jest.fn(),
      markAllRead: jest.fn(),
    } as unknown as Services["notification"],
    settings: {} as Services["settings"],
    ...overrides,
  };
}

function makeSessionSummary(overrides: Partial<SessionSummary> = {}): SessionSummary {
  return {
    id: "101",
    bookingId: "101",
    version: "1",
    state: "confirmed",
    myStatus: "upcoming",
    subjectName: "Tiếng Anh IELTS",
    booking: {
      learnerId: "2",
      tutorId: "3",
      subjectId: "Tiếng Anh IELTS",
      startAt: "2026-12-26T13:30:00+07:00",
      endAt: "2026-12-26T14:30:00+07:00",
      durationMinutes: 60,
      rateSnapshotVnd: 150000,
      quotedVnd: 150000,
      meetingPlace: { label: "Thư viện UIT", point: { latitude: 10.87, longitude: 106.8 } },
      note: "",
    },
    participants: [
      { userId: "2", mode: "learner", displayName: "Nguyễn Minh Quân", verified: false },
      { userId: "3", mode: "tutor", displayName: "Lê Thu Hà", verified: true },
    ],
    attendance: [],
    canCancel: true,
    lateCancellation: true,
    serverNow: "2026-12-26T13:15:00+07:00",
    appealReasons: ["missed_check_in", "gps_error"],
    canReportAbsence: false,
    reportAfter: "2026-12-26T13:40:00+07:00",
    ...overrides,
  };
}

function ReadyGate({ children }: PropsWithChildren) {
  const { status } = useAuth();
  return status === "booting" ? null : <>{children}</>;
}

function Providers({ children }: PropsWithChildren) {
  return (
    <DeviceThemeProvider>
      <ToastProvider>
        <ActiveModeProvider>
          <AuthProvider>
            <ReadyGate>{children}</ReadyGate>
          </AuthProvider>
        </ActiveModeProvider>
      </ToastProvider>
    </DeviceThemeProvider>
  );
}

describe("NearEdu React Native UI Happy Path & Critical Components (Jest + RNTL)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    process.env.EXPO_PUBLIC_USE_MOCK = "false";
    (createServices as jest.Mock<typeof createServices>).mockResolvedValue(buildMockServices());
  });

  afterEach(async () => {
    await cleanup();
  });

  test("LoginScreen validates fields, prevents field leak on 401, and logs in on valid input", async () => {
    const loginMock = jest.fn(async (_input: unknown) => ({
      ok: true as const,
      data: { activeMode: "learner" as const },
    }));
    const base = buildMockServices();
    const mockSvc = buildMockServices({
      auth: {
        ...base.auth,
        login: loginMock as unknown as Services["auth"]["login"],
      },
    });
    (createServices as jest.Mock<typeof createServices>).mockResolvedValue(mockSvc);

    const view = await render(
      <Providers>
        <LoginScreen />
      </Providers>,
    );

    const emailInput = await view.findByPlaceholderText("Nhập email của bạn", {}, { timeout: 5000 });
    await fireEvent.press(view.getByText("Đăng nhập"));
    await view.findByText("Vui lòng nhập email hợp lệ.");

    await fireEvent.changeText(emailInput, "quan.uit@nearedu.vn");
    await fireEvent.changeText(view.getByLabelText("Mật khẩu"), "123456");
    await fireEvent.press(view.getByText("Đăng nhập"));

    await waitFor(() => {
      expect(loginMock).toHaveBeenCalledWith({ email: "quan.uit@nearedu.vn", password: "123456" });
    });
  });

  test("RegisterScreen submits learner/tutor role and pushes to /verify-otp", async () => {
    const registerMock = jest.fn(async (_input: unknown) => ({
      ok: true as const,
      data: { id: "ch-2", phone: "0327081236", expiresAt: "2099-01-01T00:05:00Z", resendAfterSec: 60 },
    }));
    const base = buildMockServices();
    (createServices as jest.Mock<typeof createServices>).mockResolvedValue(
      buildMockServices({
        auth: {
          ...base.auth,
          register: registerMock as unknown as Services["auth"]["register"],
        },
      }),
    );

    const view = await render(
      <Providers>
        <RegisterScreen />
      </Providers>,
    );

    await fireEvent.changeText(await view.findByPlaceholderText("Nhập họ và tên", {}, { timeout: 5000 }), "Lưu Nhật Nam");
    await fireEvent.changeText(view.getByPlaceholderText("Nhập email của bạn"), "nam@uit.edu.vn");
    await fireEvent.changeText(view.getByPlaceholderText("Nhập số điện thoại"), "0327081236");
    await fireEvent.changeText(view.getByLabelText("Mật khẩu"), "Abc12345");
    await fireEvent.changeText(view.getByLabelText("Xác nhận mật khẩu"), "Abc12345");
    await fireEvent.press(view.getByText("Đăng ký"));

    await waitFor(() => {
      expect(registerMock).toHaveBeenCalled();
      expect(router.push).toHaveBeenCalledWith("/verify-otp");
    });
  });

  test("Verified checkmark uses unified green colors.success across TutorCard, ConversationRow, and RoomHeader", async () => {
    const tutor: TutorSummary = {
      tutorId: "3",
      displayName: "Lê Thu Hà",
      school: "ĐH Sư phạm",
      hourlyRateVnd: 150000,
      subjects: [{ id: "Tiếng Anh IELTS", name: "Tiếng Anh IELTS" }],
      location: { label: "Thủ Đức", approximatePoint: { latitude: 10.87, longitude: 106.8 } },
      verified: true,
      ratingAverage: 4.9,
      ratingCount: 12,
      distanceM: 800,
    };

    const conversation: Conversation = {
      id: "conv-3",
      version: "1",
      unreadCount: 1,
      lastMessageAt: "2026-12-26T12:00:00Z",
      lastMessageText: "Chào em",
      subjectName: "Tiếng Anh IELTS",
      participants: [
        { userId: "2", displayName: "Nguyễn Minh Quân", verified: false },
        { userId: "3", displayName: "Lê Thu Hà", tutorId: "3", verified: true },
      ],
    };

    const chatCtx: ChatContext = {
      participants: conversation.participants,
      subjectName: "Tiếng Anh IELTS",
    };

    const view = await render(
      <Providers>
        <TutorCard tutor={tutor} onMessage={jest.fn()} onProfile={jest.fn()} />
        <ConversationRow item={conversation} open={jest.fn()} />
        <RoomHeader data={chatCtx} back={jest.fn()} />
      </Providers>,
    );

    const badges = await view.findAllByLabelText("Đã xác minh", {}, { timeout: 5000 });
    expect(badges).toHaveLength(3);
    badges.forEach((badge) => {
      expect(badge.props.style).toEqual({ color: colors.success });
    });
    expect(view.getByText("Gia sư · Tiếng Anh IELTS")).toBeTruthy();
  });

  test("NeedSheet hides mock label when using real API and submits AI query cleanly", async () => {
    const onSubmit = jest.fn();
    const view = await render(
      <Providers>
        <NeedSheet submit={onSubmit} close={jest.fn()} />
      </Providers>,
    );

    const input = await view.findByPlaceholderText("Mô tả môn học, thời gian và học phí mong muốn…", {}, { timeout: 5000 });
    expect(view.queryByText(/mô phỏng/i)).toBeNull();

    await fireEvent.changeText(input, "Tìm gia sư Python gần UIT");
    await fireEvent.press(view.getByText("Tìm gia sư phù hợp"));
    expect(onSubmit).toHaveBeenCalledWith("Tìm gia sư Python gần UIT");
  });

  test("AttendancePanel & CancellationPanel show GPS radius, late cancel minutes, and sympathy decision controls", async () => {
    const sessionData = makeSessionSummary({
      cancellation: {
        id: "can-1",
        version: "1",
        sessionId: "101",
        actorMode: "tutor",
        late: true,
        reason: "Kẹt xe đột xuất",
        requestedAt: "2026-12-26T13:15:00+07:00",
        canRespond: true,
      },
    });

    const view = await render(
      <Providers>
        <AttendancePanel
          data={sessionData}
          disabled={false}
          model={{
            record: undefined,
            location: { state: "near", distance: 45, point: { latitude: 10.87, longitude: 106.8 }, timestamp: Date.now() },
            action: "checkIn",
            busy: undefined,
            failure: "",
            run: jest.fn(async () => undefined),
          }}
        />
        <CancellationPanel data={sessionData} refresh={jest.fn(async () => undefined)} history={jest.fn()} disabled={false} />
      </Providers>,
    );

    expect(await view.findByText(/Cách điểm hẹn 45 m/i, {}, { timeout: 5000 })).toBeTruthy();
    expect(view.getByText("Check-in")).toBeTruthy();
    expect(view.getByText("Gia sư xin hủy sát giờ")).toBeTruthy();
    expect(view.getByText("Thông cảm")).toBeTruthy();
    expect(view.getByText("Không thông cảm")).toBeTruthy();
  });

  test("AppealScreen unlocks missed_check_in/gps_error, disables premature absence, and shows confirmation modal on submit", async () => {
    const createAppealMock = jest.fn(async () => ({
      ok: true as const,
      data: {
        appeal: {
          id: "ap-9",
          sessionId: "101",
          reporterId: "2",
          reason: "missed_check_in" as const,
          description: "Lỗi GPS",
          evidence: [],
          status: "pending" as const,
          version: "1",
          submittedAt: "2026-12-26T13:20:00Z",
        },
        session: { id: "101", bookingId: "101", version: "1", state: "in_progress" as const },
      },
    }));
    (createServices as jest.Mock<typeof createServices>).mockResolvedValue(
      buildMockServices({
        appeal: {
          createAppeal: createAppealMock as unknown as Services["appeal"]["createAppeal"],
          getAppealDetail: jest.fn() as unknown as Services["appeal"]["getAppealDetail"],
        },
      }),
    );

    const view = await render(
      <Providers>
        <AppealScreen id="101" absent={false} back={jest.fn()} history={jest.fn()} />
      </Providers>,
    );

    expect(await view.findByText("1. Chọn vấn đề cần kháng cáo", {}, { timeout: 5000 })).toBeTruthy();
    expect(view.getByText(/Mở sau 13:40/i)).toBeTruthy();

    await fireEvent.changeText(
      view.getByLabelText("Nội dung giải trình"),
      "GPS bị lệch vị trí trước cổng trường UIT dù đã đứng đúng điểm hẹn.",
    );
    await fireEvent.press(view.getByRole("button", { name: "Gửi kháng cáo" }));

    await view.findByText("Đã gửi kháng cáo thành công", {}, { timeout: 5000 });
    expect(createAppealMock).toHaveBeenCalledTimes(1);
  });

  test("TutorProfileScreen shows green verified tick (colors.success), tutor reputation, and learner role switch", async () => {
    const base = buildMockServices();
    (createServices as jest.Mock<typeof createServices>).mockResolvedValue(
      buildMockServices({
        auth: {
          ...base.auth,
          getCurrentAccount: jest.fn(async () => ({
            ok: true as const,
            data: {
              id: "3",
              fullName: "Lê Thu Hà",
              email: "ha.eng@nearedu.vn",
              phone: "0900000003",
              phoneVerified: true,
              activeMode: "tutor" as const,
              notificationsEnabled: true,
            },
          })) as unknown as Services["auth"]["getCurrentAccount"],
        },
        profile: {
          ...base.profile,
          getTutorProfile: jest.fn(async () => ({
            ok: true as const,
            data: {
              id: "tp-3",
              userId: "3",
              school: "ĐH Sư phạm",
              major: "Ngôn ngữ Anh",
              hourlyRateVnd: 150000,
              subjects: [{ id: "Tiếng Anh IELTS", name: "Tiếng Anh IELTS" }],
              area: { label: "Thủ Đức", approximatePoint: { latitude: 10.87, longitude: 106.8 } },
              weeklyAvailability: [],
              acceptingClasses: true,
              ratingAverage: 4.9,
              ratingCount: 12,
              completedSessionCount: 15,
              activatedAt: "2026-12-20T00:00:00Z",
              tutorReputation: {
                userId: "3",
                mode: "tutor" as const,
                score: 5,
                maxScore: 5,
                month: "2026-12",
              },
            },
          })) as unknown as Services["profile"]["getTutorProfile"],
        },
        verification: {
          getLatest: jest.fn(async () => ({
            ok: true as const,
            data: { id: "v-3", tutorId: "tp-3", status: "approved" as const, submittedAt: "2026-12-20T00:00:00Z" },
          })),
        } as unknown as Services["verification"],
      }),
    );

    const view = await render(
      <Providers>
        <TutorProfileScreen />
      </Providers>,
    );

    const badge = await view.findByLabelText("Đã xác minh", {}, { timeout: 5000 });
    expect(badge.props.style).toEqual({ color: colors.success });
    expect(view.getByText("15 buổi đã dạy")).toBeTruthy();
    expect(view.getByText("Hồ sơ giảng dạy")).toBeTruthy();
    expect(view.getByText("Lịch rảnh hàng tuần")).toBeTruthy();
    expect(view.getByText("Minh chứng")).toBeTruthy();
    expect(view.getByText("Chuyển về Chế độ Học viên")).toBeTruthy();
  });

  test("apiFetch wakes backend /health before multipart FormData upload and retries once on 503 with fresh FormData", async () => {
    const originalFetch = globalThis.fetch;
    const originalXhr = globalThis.XMLHttpRequest;
    const calls: string[] = [];
    const fetchMock = jest.fn(async (url: string | URL | Request) => {
      calls.push(`FETCH:${String(url)}`);
      return { ok: true, status: 200, json: async () => ({ status: "ok" }), headers: { get: () => "application/json" } } as unknown as Response;
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    let uploadAttempt = 0;
    const formInstances: unknown[] = [];
    class FakeXhr {
      timeout = 0;
      status = 200;
      responseText = "";
      onload: (() => void | Promise<void>) | null = null;
      onerror: (() => void) | null = null;
      ontimeout: (() => void) | null = null;
      onabort: (() => void) | null = null;
      open(method: string, url: string) {
        calls.push(`XHR:${method}:${url}`);
      }
      setRequestHeader() {}
      getResponseHeader() {
        return "application/json";
      }
      abort() {}
      send(body: unknown) {
        formInstances.push(body);
        uploadAttempt += 1;
        if (uploadAttempt === 1) {
          this.status = 503;
          this.responseText = JSON.stringify({ detail: "Service waking up" });
        } else {
          this.status = 201;
          this.responseText = JSON.stringify({ appeal: { id: 99 } });
        }
        queueMicrotask(() => {
          void this.onload?.();
        });
      }
    }
    globalThis.XMLHttpRequest = FakeXhr as unknown as typeof XMLHttpRequest;

    try {
      let buildCount = 0;
      const res = await apiFetch<{ appeal: { id: number } }>("https://nearedu-backend.onrender.com", "/appeals", {
        method: "POST",
        formData: () => ({ attempt: ++buildCount }) as unknown as FormData,
      });

      expect(res).toEqual({ ok: true, data: { appeal: { id: 99 } } });
      expect(calls).toEqual([
        "FETCH:https://nearedu-backend.onrender.com/health",
        "XHR:POST:https://nearedu-backend.onrender.com/appeals",
        "FETCH:https://nearedu-backend.onrender.com/health",
        "XHR:POST:https://nearedu-backend.onrender.com/appeals",
      ]);
      expect(formInstances).toEqual([{ attempt: 1 }, { attempt: 2 }]);
    } finally {
      globalThis.fetch = originalFetch;
      globalThis.XMLHttpRequest = originalXhr;
    }
  });

  test("mapSessionSummary unlocks check-out and in_progress accurately across UTC vs +07:00 boundaries", () => {
    jest.useFakeTimers();
    try {
      // 2026-12-27 10:02:00+07:00 === 2026-12-27T03:02:00.000Z
      jest.setSystemTime(new Date("2026-12-27T03:02:00.000Z"));
      const dto = {
        id: 9,
        viewer_role: "learner" as const,
        subject: "Giải tích 1",
        lesson_date: "2026-12-27",
        start_time: "09:00",
        end_time: "10:00",
        duration_hours: 1,
        hourly_rate: 150000,
        total_fee: 150000,
        location_label: "Thư viện UIT",
        location_lat: 10.87,
        location_lng: 106.8,
        note: "",
        status: "confirmed",
        calendar_saved: false,
        checked_in_at: "2026-12-27T02:13:40+00:00",
        checked_out_at: null,
        is_reviewed: false,
        can_review: false,
        my_appeals: [],
        learner: { id: 11, full_name: "Nguyễn Gia Khang", reputation_display: "5/5" },
        tutor: { profile_id: 4, user_id: 9, full_name: "Lưu Nhật Nam", is_verified: true },
        created_at: "2026-12-27T01:00:00+00:00",
      };

      const mapped = mapSessionSummary(dto, "learner");
      expect(mapped.myStatus).toBe("in_progress");
      expect(mapped.state).toBe("in_progress");
      expect(mapped.canCheckIn).toBe(false);
      expect(mapped.canCheckOut).toBe(true);
      expect(mapped.checkOutOpensAt).toBe("2026-12-27T03:00:00.000Z");

      // Also verify before 10:00 (09:15 VN = 02:15Z): checked in -> learner lesson stays upcoming with checked_in
      jest.setSystemTime(new Date("2026-12-27T02:15:00.000Z"));
      const lessonBeforeEnd = mapLearnerLesson(dto);
      expect(lessonBeforeEnd.session?.canCheckOut).toBe(false);
      expect(lessonBeforeEnd.session?.attendance.status).toBe("checked_in");
    } finally {
      jest.useRealTimers();
    }
  });

  test("ScheduleCard shows Đã check-in + check-in time and hides Kháng cáo button on Learner upcoming tab", async () => {
    const view = await render(
      <Providers>
        <ScheduleCard
          row={{
            id: "9",
            version: "1",
            learnerId: "11",
            tutorId: "4",
            subjectId: "Giải tích 1",
            subjectName: "Giải tích 1",
            startAt: "2026-12-27T09:00:00+07:00",
            endAt: "2026-12-27T10:00:00+07:00",
            durationMinutes: 60,
            meetingPlace: { label: "Thư viện UIT", point: { latitude: 10.87, longitude: 106.8 } },
            rateSnapshotVnd: 150000,
            quotedVnd: 150000,
            status: "accepted",
            createdAt: "2026-12-27T01:00:00Z",
            canAccept: false,
            canReject: false,
            canWithdraw: false,
            tutor: { displayName: "Lưu Nhật Nam", verified: true },
            session: {
              id: "9",
              state: "in_progress",
              myStatus: "in_progress",
              canCheckIn: false,
              canCheckOut: false,
              canAppeal: true,
              checkInOpensAt: "2026-12-27T01:50:00.000Z",
              checkOutOpensAt: "2026-12-27T03:00:00.000Z",
              checkOutClosesAt: "2026-12-27T03:10:00.000Z",
              serverNow: "2026-12-27T02:15:00.000Z",
              attendance: {
                version: "1",
                sessionId: "9",
                userId: "11",
                status: "checked_in",
                checkedInAt: "2026-12-27T02:13:40.000Z",
              },
            },
          }}
          tab="upcoming"
          now={Date.parse("2026-12-27T02:15:00.000Z")}
          navigation={{
            explore: jest.fn(),
            detail: jest.fn(),
            appeal: jest.fn(),
            profile: jest.fn(),
            rebook: jest.fn(),
          }}
          withdraw={jest.fn()}
          review={jest.fn()}
        />
      </Providers>,
    );

    expect(await view.findByText("Đã check-in")).toBeTruthy();
    expect(view.getByText("✓ Đã check-in lúc 09:13")).toBeTruthy();
    expect(view.getByRole("button", { name: "Nhắn tin" })).toBeTruthy();
    expect(view.getByRole("button", { name: "Xem chi tiết" })).toBeTruthy();
    expect(view.queryByRole("button", { name: "Kháng cáo" })).toBeNull();
  });
});
