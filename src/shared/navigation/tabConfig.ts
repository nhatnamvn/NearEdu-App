import type { ActiveMode, TabConfig, TabName } from "./types";

const calendar = { active: "calendar", inactive: "calendar-outline" } as const;
const shared = {
  messages: { title: "Tin nhắn", active: "chatbubbles", inactive: "chatbubbles-outline" },
  profile: { title: "Hồ sơ", active: "person", inactive: "person-outline" },
} as const;

export const tabs: Record<ActiveMode, Record<TabName, TabConfig>> = {
  learner: {
    index: { title: "Khám phá", active: "compass", inactive: "compass-outline" },
    schedule: { title: "Lịch học", ...calendar },
    ...shared,
  },
  tutor: {
    index: { title: "Yêu cầu", active: "document-text", inactive: "document-text-outline" },
    schedule: { title: "Lịch dạy", ...calendar },
    ...shared,
  },
};
