import type { UpdateAvailabilityInput, Coordinates, PublicLocation, Subject } from "../types/domain";
import { bookingDurations, bookingQuote } from "./bookingRules";

export type Interval = UpdateAvailabilityInput["slots"][number];

export function rateAllowed(value: number) {
  return bookingDurations.every(duration => bookingQuote(value, duration) !== undefined);
}

export function subjectsAllowed(ids: readonly string[], catalogue: readonly Subject[]) {
  return ids.length > 0 && new Set(ids).size === ids.length && ids.every(id => catalogue.some(s => s.id === id));
}

export function compareSlots(a: Interval, b: Interval) {
  return a.weekday - b.weekday || a.startMinute - b.startMinute;
}

export function slotIssue(slots: readonly Interval[]) {
  const sorted = [...slots].sort(compareSlots);
  for (const [i, slot] of sorted.entries()) {
    const { weekday, startMinute, endMinute } = slot;
    if (![weekday,startMinute,endMinute].every(Number.isInteger) || weekday < 1 || weekday > 7 ||
      startMinute < 0 || startMinute >= endMinute || endMinute > 1440) return "invalid";
    const prev = sorted[i - 1];
    if (prev && prev.weekday === weekday && startMinute < prev.endMinute && endMinute > prev.startMinute) return "overlap";
  }
}

// Send only the confirmed representative pin, without street, accuracy or device metadata.
export function teachingArea(point: Coordinates, label = ""): PublicLocation | undefined {
  if (!Number.isFinite(point?.latitude) || !Number.isFinite(point?.longitude) ||
    Math.abs(point.latitude) > 90 || Math.abs(point.longitude) > 180) return;
  const latitude = Number(point.latitude.toFixed(3));
  const longitude = Number(point.longitude.toFixed(3));
  return { approximatePoint: { latitude, longitude }, label: label.trim() || "Khu vực " + latitude + ", " + longitude };
}
