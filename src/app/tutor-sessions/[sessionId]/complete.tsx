import { useLocalSearchParams, useRouter } from "expo-router";
import TutorSessionScreen from "@/features/session/screens/TutorSessionScreen";

export default function TutorSessionCompleteRoute() {
  const { sessionId } = useLocalSearchParams<{ sessionId: string }>();
  const id = typeof sessionId === "string" ? sessionId : "";
  const router = useRouter();
  return <TutorSessionScreen key={id} id={id}
    back={() => router.dismissTo({ pathname: "/tutor/schedule", params: { completedId: id } })} />;
}
