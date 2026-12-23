import type { Account, BookingRequest, CalendarBinding, DevicePermissions, LearningSession,
  LocalReminderBinding, TutorProfile, UserSettings } from "@/types/domain";
import { byId } from "../utils/mockIds";

export function makeSettings(accounts: Account[], sessions: LearningSession[], bookings: BookingRequest[], tutors: TutorProfile[]) {
  const settings: UserSettings[] = accounts.map(({ id }, i) => ({
    userId: id, version: "1", reminders: { remindersEnabled: i % 3 !== 2 },
  }));
  const granted: DevicePermissions = { camera: "granted", calendar: "granted", location: "granted",
    notifications: "granted", photoLibrary: "granted" };
  const permissions = {
    granted,
    denied: { ...granted, location: "denied", notifications: "denied", camera: "denied" },
    fresh: { camera: "undetermined", calendar: "undetermined", location: "undetermined",
      notifications: "undetermined", photoLibrary: "undetermined" },
  } satisfies Record<string, DevicePermissions>;
  const calendars: CalendarBinding[] = [];
  const reminders: LocalReminderBinding[] = [];
  for (const s of sessions.filter(s => s.state === "confirmed")) {
    const b = byId(bookings, s.bookingId);
    for (const userId of [b.learnerId, byId(tutors, b.tutorId).userId]) {
      const key = userId + "-" + s.id;
      const binding = { userId, sessionId: s.id, deviceKey: "device-" + userId };
      if (calendars.length === 0 || userId !== accounts[0].id) calendars.push({ ...binding, calendarEventId: "calendar-" + key });
      if (settings.find(p => p.userId === userId)?.reminders.remindersEnabled) {
        reminders.push({ ...binding, checkInReminderId: "in-" + key, checkOutReminderId: "out-" + key });
      }
    }
  }
  return { settings, calendars, reminders, permissions };
}
