import type { EntityId, MutationInput, Versioned } from "../common";

export interface AttendanceReminder {
  userId: string;
  mode: import("../../shared/navigation/types").ActiveMode;
  sessionId: string;
  subjectName?: string;
  kind: "check-in" | "check-out";
  at: string;
}
export interface ReminderPlan {
  /** Only a complete account-wide snapshot may retire existing alarms. */
  complete: boolean;
  settings: UserSettings;
  reminders: AttendanceReminder[];
}
export interface ReminderSettings {
  remindersEnabled: boolean;
}

export interface UserSettings extends Versioned {
  userId: EntityId;
  reminders: ReminderSettings;
}

export type UpdateReminderSettingsInput = ReminderSettings & MutationInput;

// Device state is independent of the user's server preferences.
export type DevicePermissionStatus = "undetermined" | "granted" | "denied" | "limited" | "unavailable";

export interface DevicePermissions {
  location: DevicePermissionStatus;
  camera: DevicePermissionStatus;
  calendar: DevicePermissionStatus;
  notifications: DevicePermissionStatus;
  photoLibrary: DevicePermissionStatus;
}

interface DeviceBinding {
  userId: EntityId;
  sessionId: EntityId;
  deviceKey: string;
}

/** One-way calendar export. Its 30-minute alert is separate from local attendance reminders. */
export interface CalendarBinding extends DeviceBinding {
  calendarEventId: string;
}

export interface LocalReminderBinding extends DeviceBinding {
  checkInReminderId?: string;
  checkOutReminderId?: string;
}
