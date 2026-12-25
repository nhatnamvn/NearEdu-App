import { useCallback, useEffect, useState } from "react";
import { BackHandler } from "react-native";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useRecommendationRequest } from "@/features/discovery/providers/RecommendationProvider";
import TutorDetailScreen from "@/features/tutor/screens/TutorDetailScreen";

export default function TutorDetailRoute() {
  const router = useRouter();
  const { tutorId } = useLocalSearchParams<{ tutorId: string }>();
  const { origin, setOrigin, lastCenter } = useRecommendationRequest();
  // Capture this entry's origin once. A later deep link must not change a stacked profile.
  const [entry] = useState(origin);
  const center = (entry?.tutorId === tutorId ? entry.center : undefined) ?? lastCenter;
  useEffect(() => { if (entry) setOrigin(undefined); }, [entry, setOrigin]);
  const back = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace("/learner");
  }, [router]);
  useFocusEffect(useCallback(() => {
    const listener = BackHandler.addEventListener("hardwareBackPress", () => {
      back();
      return true;
    });
    return () => listener.remove();
  }, [back]));
  return <TutorDetailScreen tutorId={tutorId} center={center} back={back} onBook={id => {
    if (center) setOrigin({ tutorId: id, center });
    router.push({ pathname: "/booking/[tutorId]", params: { tutorId: id } });
  }} />;
}
