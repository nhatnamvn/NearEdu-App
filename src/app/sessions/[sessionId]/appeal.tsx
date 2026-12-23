import { useLocalSearchParams, useRouter } from "expo-router";
import AppealScreen from "@/features/appeal/AppealScreen";

export default function AppealRoute() {
  const router = useRouter();
  const params = useLocalSearchParams<{ sessionId: string; report?: string }>();
  const sessionId = typeof params.sessionId === "string" ? params.sessionId : "";
  return <AppealScreen key={sessionId + params.report} id={sessionId} absent={params.report === "absence"}
    back={() => router.canGoBack() ? router.back() : router.replace({ pathname: "/sessions/[sessionId]", params: { sessionId } })}
    history={() => router.dismissTo({ pathname: "/learner/schedule", params: { tab: "history", updatedId: sessionId } })} />;
}
