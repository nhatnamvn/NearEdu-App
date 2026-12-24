import type { Coordinates, LocationSelection } from "@/types/domain";
import { validPoint } from "./mapBridge";

// Camera padding is deliberately wider than the coarse service envelope.
// Neither rectangle represents a national boundary.
export const discoveryCamera = {
  bounds: [[5, 99], [26, 120]],
  initial: [10.8723, 106.7955],
  minZoom: 6,
};

export function possibleSearchPoint(p: Coordinates) {
  return validPoint(p) && p.latitude >= 7 && p.latitude <= 24 &&
    p.longitude >= 101 && p.longitude <= 118;
}

export function locationTitle(center?: LocationSelection) {
  if (!center) return "Chọn vị trí tìm kiếm";
  return center.label?.trim() || (center.source === "gps" ? "Vị trí hiện tại" : "Vị trí đã ghim");
}

type Area = {
  isoCountryCode?: string | null;
  district?: string | null;
  subregion?: string | null;
  city?: string | null;
  region?: string | null;
};

// Look up one confirmed point only. No street, house number or raw coordinates in the label.
export async function resolveSearchPoint(point: Coordinates, lookup: () => Promise<Area | undefined>,
  current: () => boolean, timeoutMs = 3000) {
  if (!current()) return;
  if (!possibleSearchPoint(point)) return { outside: true } as const;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let area: Area | undefined;
  try {
    area = await Promise.race([lookup(), new Promise<undefined>(resolve => {
      timer = setTimeout(() => resolve(undefined), timeoutMs);
    })]);
  } catch {
    // Missing permission or a network failure should not prevent manual search.
  } finally {
    clearTimeout(timer);
  }
  if (!current()) return;
  const country = area?.isoCountryCode?.trim().toUpperCase();
  if (country && /^[A-Z]{2}$/.test(country) && country !== "VN") return { outside: true } as const;
  const label = [area?.district, area?.subregion, area?.city, area?.region]
    .map(value => value?.trim()).find(Boolean);
  return { outside: false, label } as const;
}
