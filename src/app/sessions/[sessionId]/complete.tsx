import { useLocalSearchParams, useRouter } from "expo-router";
import LearnerSessionScreen from "@/features/session/screens/LearnerSessionScreen";

export default function CompletionRoute() {
  const router = useRouter();
  const params = useLocalSearchParams<{ sessionId: string }>();
  const sessionId = typeof params.sessionId === "string" ? params.sessionId : "";
  return <LearnerSessionScreen key={sessionId} id={sessionId}
    back={() => router.dismissTo({ pathname: "/learner/schedule", params: { tab: "history", completedId: sessionId } })}
    navigation={{ rebook: (tutorId, subjectId) => router.push({ pathname: "/booking/[tutorId]", params: { tutorId, subjectId } }) }} />;
}
