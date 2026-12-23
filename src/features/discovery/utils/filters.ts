import type { PaginatedResult, ServiceResponse } from "@/types/common";
import type { StudyPeriod, Subject, TutorSearchFilter } from "@/types/domain";

export type FilterValues = Pick<TutorSearchFilter, "subjectIds" | "radiusM" | "verifiedOnly" | "priceRange" | "periods">;
export const defaults: FilterValues = { radiusM: 5000, subjectIds: [], verifiedOnly: false };
export const periods: Record<StudyPeriod, string> = {
  morning: "Sáng", afternoon: "Chiều", evening: "Tối", weekend: "Cuối tuần",
};
// Provisional integer VND bands. The service accepts inclusive bounds.
export const prices: { label: string; range?: FilterValues["priceRange"] }[] = [
  { label: "Dưới 100k", range: { maxVnd: 99999 } },
  { label: "100k – dưới 150k", range: { minVnd: 100000, maxVnd: 149999 } },
  { label: "150k đến hết 250k", range: { minVnd: 150000, maxVnd: 250000 } },
  { label: "Mọi mức giá" },
];
export function priceOption(filter: FilterValues) {
  return prices.find(p => p.range?.minVnd === filter.priceRange?.minVnd &&
    p.range?.maxVnd === filter.priceRange?.maxVnd);
}
export function toggle<T>(items: readonly T[], item: T) {
  return items.includes(item) ? items.filter(x => x !== item) : [...items, item];
}
export function countGroups(f: FilterValues) {
  return [f.subjectIds.length, f.radiusM !== defaults.radiusM, f.priceRange, f.periods?.length, f.verifiedOnly]
    .filter(Boolean).length;
}
function normalize(text: string) {
  return text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").trim();
}
export function findSubjects(items: readonly Subject[], text: string) {
  const term = normalize(text);
  return items.filter(s => normalize(s.name).includes(term));
}
export function prioritySubjects(subjects: readonly Subject[], ids: readonly string[]) {
  return [...subjects].sort((a,b) => Number(ids.includes(b.id)) - Number(ids.includes(a.id))).slice(0, 2);
}

// Follow cursors for counts and small catalogues even if the server caps the page size.
export async function collectPages<T>(
  fetch: (cursor?: string) => ServiceResponse<PaginatedResult<T>>,
  active: () => boolean,
) {
  const items: T[] = [];
  const seen = new Set<string>();
  let cursor: string | undefined;
  do {
    const response = await fetch(cursor);
    if (!active()) return;
    if (!response.ok) return response;
    items.push(...response.data.items);
    cursor = response.data.nextCursor ?? undefined;
    if (cursor !== undefined) {
      if (seen.has(cursor)) throw Error("Repeated cursor");
      seen.add(cursor);
    }
  } while (cursor !== undefined);
  return { ok: true as const, data: items };
}
