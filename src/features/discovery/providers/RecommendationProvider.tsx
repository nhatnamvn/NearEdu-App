import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useRouter } from "expo-router";
import type { Coordinates, RecommendationRequest } from "@/types/domain";

type Origin = { tutorId: string; center: Coordinates };
type Context = {
  request?: RecommendationRequest;
  setRequest: (request?: RecommendationRequest) => void;
  origin?: Origin;
  setOrigin: (origin?: Origin) => void;
  lastCenter?: Coordinates;
  setLastCenter: (center?: Coordinates) => void;
};
const RecommendationContext = createContext<Context | null>(null);

// Keep coordinates and free text out of URLs and persistent storage.
export function RecommendationProvider({ active, children }: { active: boolean; children: ReactNode }) {
  const [request, setRequest] = useState<RecommendationRequest>();
  const [origin, setOrigin] = useState<Origin>();
  const [lastCenter, setLastCenter] = useState<Coordinates>();
  useEffect(() => {
    if (!active) {
      setRequest(undefined);
      setOrigin(undefined);
      setLastCenter(undefined);
    }
  }, [active]);
  return <RecommendationContext.Provider value={{
    request: active ? request : undefined, setRequest,
    origin: active ? origin : undefined, setOrigin,
    lastCenter: active ? lastCenter : undefined, setLastCenter,
  }}>
    {children}
  </RecommendationContext.Provider>;
}

export function useRecommendationRequest() {
  const value = useContext(RecommendationContext);
  if (!value) throw Error("Missing RecommendationProvider");
  return value;
}

export function useOpenTutor(center?: Coordinates) {
  const { setOrigin } = useRecommendationRequest();
  const router = useRouter();
  return (tutorId: string) => {
    setOrigin(center ? { tutorId, center } : undefined);
    router.push({ pathname: "/tutors/[tutorId]", params: { tutorId } });
  };
}
