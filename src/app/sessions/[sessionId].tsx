import { useLocalSearchParams, useRouter } from "expo-router";
import LearnerSessionScreen from "@/features/session/screens/LearnerSessionScreen";

export default function SessionRoute() {
  const router = useRouter();
  const params = useLocalSearchParams<{ sessionId: string }>();
  const sessionId = typeof params.sessionId === "string" ? params.sessionId : "";
  return <LearnerSessionScreen key={sessionId} id={sessionId}
    back={() => router.canGoBack() ? router.back() : router.replace("/learner/schedule")}
    navigation={{
      history: () => router.dismissTo({ pathname: "/learner/schedule", params: { tab: "history", updatedId: sessionId } }),
      appeal: absent => router.push({ pathname: "/sessions/[sessionId]/appeal", params: { sessionId, report: absent ? "absence" : "attendance" } }),
      profile: tutorId => router.push({ pathname: "/tutors/[tutorId]", params: { tutorId } }),
      complete: () => router.replace({ pathname: "/sessions/[sessionId]/complete", params: { sessionId } }),
    }} />;
}
