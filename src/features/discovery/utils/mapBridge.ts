import type { Coordinates, TutorSummary } from "@/types/domain";
import { formatMarker } from "./format";

export function validPoint(value: unknown): value is Coordinates {
  if (!value || typeof value !== "object") return false;
  const { latitude, longitude } = value as Partial<Coordinates>;
  return typeof latitude === "number" && Math.abs(latitude) <= 90 &&
    typeof longitude === "number" && Math.abs(longitude) <= 180;
}

export type MapEvent =
  | { type: "MAP_READY" | "MAP_ERROR" | "CLEAR_SELECTION" }
  | { type: "LOCATION_SELECTED"; point: Coordinates }
  | { type: "MARKER_SELECTED"; ids: string[] };

export function parseEvent(raw: string): MapEvent | undefined {
  if (raw.length > 16384) return;
  try {
    const data = JSON.parse(raw);
    switch (data?.type) {
      case "MAP_READY":
      case "MAP_ERROR":
      case "CLEAR_SELECTION": return { type: data.type };
      case "LOCATION_SELECTED":
        if (validPoint(data.point)) {
          const { latitude, longitude } = data.point;
          return { type: data.type, point: { latitude, longitude } };
        }
        break;
      case "MARKER_SELECTED":
        if (Array.isArray(data.ids) && data.ids.length && data.ids.every((v: unknown) =>
          typeof v === "string" && v.length > 0 && v.length <= 128)) {
          return { type: data.type, ids: [...new Set<string>(data.ids)] };
        }
    }
  } catch { /* Ignore malformed bridge traffic. */ }
}

export function markers(rows: readonly TutorSummary[]) {
  return rows.filter(t => validPoint(t.location.approximatePoint)).map(t => {
    const { latitude, longitude } = t.location.approximatePoint;
    return { id: t.tutorId, latitude, longitude, rate: t.hourlyRateVnd, price: formatMarker(t.hourlyRateVnd), verified: t.verified };
  });
}

export type MapCommand =
  | { type: "SET_SEARCH"; point?: Coordinates; source?: "gps" | "demo" | "manual"; radius: number; tutors: ReturnType<typeof markers> }
  | { type: "SET_SELECTION"; id?: string; inset: number }
  | { type: "SET_PIN"; active: boolean; point?: Coordinates }
  | { type: "SET_CAMERA"; point?: Coordinates }
  | { type: "SHOW_MEETING"; point: Coordinates; device?: Coordinates; radius: number }
  | { type: "RECENTER" };
