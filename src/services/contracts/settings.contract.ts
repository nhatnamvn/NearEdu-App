import type { ServiceResponse } from "@/types/common";
import type { UpdateReminderSettingsInput, UserSettings } from "@/types/domain";

export interface SettingsService {
  getReminderPlan(): ServiceResponse<import("../../types/domain").ReminderPlan>;
  getSettings(): ServiceResponse<UserSettings>;
  updateReminders(input: UpdateReminderSettingsInput): ServiceResponse<UserSettings>;
}
