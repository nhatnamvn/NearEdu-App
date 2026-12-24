import { useEffect, useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useRecommendationRequest } from "@/features/discovery/providers/RecommendationProvider";
import CreateBookingScreen from "@/features/booking/screens/CreateBookingScreen";

export default function BookingRoute() {
  const { tutorId, subjectId } = useLocalSearchParams<{ tutorId: string; subjectId?: string }>();
  const router = useRouter();
  const { origin, setOrigin } = useRecommendationRequest();
  const [entry] = useState(origin);
  useEffect(() => { if (entry) setOrigin(undefined); }, [entry, setOrigin]);
  return <CreateBookingScreen tutorId={tutorId} subjectId={typeof subjectId === "string" ? subjectId : undefined}
    calendar={bookingId => router.dismissTo({ pathname: "/learner/schedule", params: { bookingId } })}
    camera={entry?.tutorId === tutorId ? entry.center : undefined}
    back={() => router.canGoBack() ? router.back() : router.replace("/learner")}
    home={() => router.dismissTo("/learner")} />;
}
