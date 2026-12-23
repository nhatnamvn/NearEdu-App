import type { DateOnly, EntityId, Minutes, MutationInput, TimeInterval, Versioned, Weekday } from "../common";

/** Local minutes from midnight. Same-day intervals must not overlap. */
export interface AvailabilitySlot {
  readonly id: EntityId;
  weekday: Weekday;
  startMinute: Minutes;
  endMinute: Minutes;
}

export interface WeeklyAvailability extends Versioned {
  tutorId: EntityId;
  slots: readonly AvailabilitySlot[];
}

export interface UpdateAvailabilityInput extends MutationInput {
  slots: readonly Omit<AvailabilitySlot, "id">[];
}

export interface AvailableDateInput {
  tutorId: EntityId;
  date: DateOnly;
}

/** Bookable interval after conflicts have been excluded. */
export type AvailableTimeSlot = TimeInterval;
