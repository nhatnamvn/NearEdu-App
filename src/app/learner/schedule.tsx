import { useLocalSearchParams, useRouter } from "expo-router";
import LearnerScheduleScreen from "@/features/schedule/screens/LearnerScheduleScreen";

export default function ScheduleRoute() {
  const { tab, bookingId, completedId, updatedId } = useLocalSearchParams<{ tab?: string; bookingId?: string; completedId?: string; updatedId?: string }>();
  const router = useRouter();
  return <LearnerScheduleScreen key={updatedId ?? completedId ?? bookingId ?? tab} initialTab={updatedId || completedId ? "history" : bookingId ? "pending" : tab}
    navigation={{
      explore: () => router.navigate("/learner"),
      appeal: sessionId => router.push({ pathname: "/sessions/[sessionId]/appeal", params: { sessionId } }),
      detail: sessionId => router.push({ pathname: "/sessions/[sessionId]", params: { sessionId } }),
      profile: tutorId => router.push({ pathname: "/tutors/[tutorId]", params: { tutorId } }),
      rebook: params => router.push({ pathname: "/booking/[tutorId]", params }),
    }} />;
}
