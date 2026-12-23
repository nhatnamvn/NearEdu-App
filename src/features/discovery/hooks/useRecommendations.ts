import { useCallback } from "react";
import { useServices } from "@/features/auth/providers/AuthProvider";
import type { RecommendationRequest } from "@/types/domain";
import { usePagedQuery } from "./usePagedQuery";

export function useRecommendations(request?: RecommendationRequest) {
  const { discovery } = useServices();
  const fetch = useCallback((cursor?: string) => {
    if (!request) throw Error("Missing request");
    return discovery.getRecommendations({ ...request, cursor });
  }, [discovery, request]);
  return usePagedQuery(request ? fetch : undefined);
}
