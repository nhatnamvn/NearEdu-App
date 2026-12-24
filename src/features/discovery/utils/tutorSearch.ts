import type { DiscoveryService } from "@/services/contracts";
import type { TutorSearchFilter, TutorSearchResult } from "@/types/domain";

export type SearchState = {
  filter: TutorSearchFilter;
  result?: TutorSearchResult;
  phase: "loading" | "refreshing" | "loadingMore" | "idle";
  error?: string;
  retryPage?: boolean;
};

// Each mounted discovery screen owns one request queue. Changing the query or
// leaving the account invalidates the in-flight response before it can publish.
export function createTutorSearch() {
  let version = 0;
  let pending = false;

  function invalidate() {
    version++;
    pending = false;
  }
  async function load(api: DiscoveryService, filter: TutorSearchFilter, publish: (state: SearchState) => void,
    previous?: TutorSearchResult, more = false) {
    if (pending || (more && !previous?.nextCursor)) return;
    pending = true;
    const id = ++version;
    publish({ filter, result: previous, phase: more ? "loadingMore" : previous ? "refreshing" : "loading" });
    function fail(error: string) {
      if (id === version) publish({ filter, result: previous, error, phase: "idle", retryPage: more });
    }
    try {
      const response = await api.searchTutors({ ...filter, cursor: more ? previous?.nextCursor ?? undefined : undefined });
      if (id !== version) return;
      if (!response.ok) return fail(response.error.message);
      const page = response.data;
      const items = more && previous
        ? Array.from(new Map([...previous.items, ...page.items].map(t => [t.tutorId, t])).values())
        : page.items;
      publish({ filter, result: { items, nextCursor: page.nextCursor }, phase: "idle" });
    } catch {
      fail("Không thể tải gia sư.");
    } finally { if (id === version) pending = false; }
  }
  return { load, invalidate };
}
