import type { AvailabilitySlot, WeeklyAvailability } from "@/types/domain";
import type { Weekday } from "@/types/common";
import { id } from "../utils/mockIds";
import type { MockClock } from "../utils/mockClock";

type Window = [Weekday, number, number];
const weekdays: Weekday[] = [1, 2, 3, 4, 5, 6, 7];

export function makeAvailability(clock: MockClock, tutorIds: string[]): WeeklyAvailability[] {
  return tutorIds.map((tutorId, i) => {
    let windows: Window[];
    if (i === 22) {
      windows = [[6, 420, 600], [6, 780, 960], [6, 1080, 1260], [7, 480, 660], [7, 840, 1020]];
    } else if (i === 10 || i === 11) {
      // Two demonstration windows cover the reference time only during teaching hours.
      const start = Math.min(1110, Math.max(420, Math.floor(clock.today.minute / 30) * 30 - 60));
      windows = weekdays.map(d => d === clock.today.weekday ? [d, start, start + 180] : [d, 1080, 1260]);
    } else if (i === 18) {
      windows = weekdays.map(d => [d, 480, 660]);
    } else if (i === 9) {
      windows = weekdays.map(d => [d, 1110, 1290]);
    } else {
      const am = i % 2 ? 420 : 480;
      const pm = i % 3 ? 780 : 840;
      windows = [[1, am, am + 180], [2, 1080, 1260], [3, pm, pm + 180],
        [4, 1080, 1260], [6, am, am + 180], [7, pm, pm + 180]];
      if (i % 3 === 0) windows.push([6, 1080, 1260]);
    }
    const slots = windows.map(([weekday, startMinute, endMinute], j): AvailabilitySlot => ({
      id: id("slot", i * 7 + j + 1), weekday, startMinute, endMinute,
    }));
    return { tutorId, slots, version: "1" };
  });
}
