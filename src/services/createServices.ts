import { getApiBaseUrl, useMockServices } from "../config/environment";
import type { ActiveMode } from "../shared/navigation/types";
import type { PublicLocation } from "../types/domain/location";
import type * as Contracts from "./contracts";

export type DevelopmentGoogleProvider = {
  choices: readonly { id: string; fullName: string; email: string; avatarUrl?: string; scenario: string }[];
  select: (choiceId: string) => string;
  cancel: (flowId: string) => void;
};

export interface Services {
  developmentGoogle?: DevelopmentGoogleProvider;
  /** Optional public search anchors supplied only by the development adapter. */
  developmentAreas?: readonly PublicLocation[];
  auth: Contracts.AuthService;
  profile: Contracts.ProfileService;
  verification: Contracts.VerificationService;
  subject: Contracts.SubjectService;
  discovery: Contracts.DiscoveryService;
  availability: Contracts.AvailabilityService;
  booking: Contracts.BookingService;
  session: Contracts.SessionService;
  attendance: Contracts.AttendanceService;
  reputation: Contracts.ReputationService;
  review: Contracts.ReviewService;
  appeal: Contracts.AppealService;
  chat: Contracts.ChatService;
  notification: Contracts.NotificationService;
  settings: Contracts.SettingsService;
}

// Called once at composition time. No adapter is loaded by importing the public barrel.
export async function createServices(options: { onMutation?: (operation:string) => void; getActiveMode?: () => ActiveMode } = {}): Promise<Services> {
  if (useMockServices()) {
    // Keep the literal require inside the dev branch so Metro can prune the whole graph.
    // Node's test runner does not define __DEV__.
    if (typeof __DEV__ === "undefined" || __DEV__) {
      const mock: typeof import("./mock") = require("./mock");
      const store = mock.createMockStore({ ...options });
      return { ...mock.createMockServices(store), developmentAreas: store.developmentAreas, developmentGoogle: store.google.provider };
    }
  }
  const apiUrl = getApiBaseUrl();
  if (!apiUrl) {
    throw new Error("Chưa cấu hình EXPO_PUBLIC_API_URL cho NearEdu. Không thể khởi tạo dịch vụ thật.");
  }
  const api: typeof import("./api") = require("./api");
  return api.createApiServices(apiUrl, options);
}
