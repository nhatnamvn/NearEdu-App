import { useLocalSearchParams, useRouter } from "expo-router";
import TutorSessionScreen from "@/features/session/screens/TutorSessionScreen";

export default function TutorSessionRoute() {
  const { sessionId } = useLocalSearchParams<{ sessionId: string }>();
  const id = typeof sessionId === "string" ? sessionId : "";
  const router = useRouter();
  return <TutorSessionScreen key={id} id={id}
    back={() => router.canGoBack() ? router.back() : router.replace("/tutor/schedule")}
    complete={() => router.replace({ pathname: "/tutor-sessions/[sessionId]/complete", params: { sessionId: id } })} />;
}
