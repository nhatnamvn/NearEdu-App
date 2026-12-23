import type { EntityId } from "../common";

export interface Coordinates {
  latitude: number;
  longitude: number;
}

export interface PublicLocation {
  areaId?: EntityId;
  label: string;
  approximatePoint: Coordinates;
}

export interface MeetingLocation {
  label: string;
  point: Coordinates;
  directionsNote?: string;
}

/** Discovery only. Manual pins cannot substitute for attendance GPS. */
export interface LocationSelection {
  source: "gps" | "manual";
  point: Coordinates;
  label?: string;
}
