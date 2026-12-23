import type { Coordinates } from "../types/domain";

export const earthRadius = 6371000;
export const attendanceRadiusM = 200;

export function distanceMeters(a: Coordinates, b: Coordinates) {
  const rad = Math.PI / 180;
  const h = Math.sin((a.latitude - b.latitude) * rad / 2) ** 2 +
    Math.cos(a.latitude * rad) * Math.cos(b.latitude * rad) * Math.sin((a.longitude - b.longitude) * rad / 2) ** 2;
  const meters = 2 * earthRadius * Math.asin(Math.sqrt(Math.min(1, h)));
  // The same 200 m point can lose a fraction of a nanometre when subtracting two doubles.
  return Math.abs(meters - attendanceRadiusM) < 1e-9 ? attendanceRadiusM : meters;
}
