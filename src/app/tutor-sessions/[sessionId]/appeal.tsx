import { useLocalSearchParams, useRouter } from "expo-router";
import AppealScreen from "@/features/appeal/AppealScreen";

export default function TutorAppealRoute() {
  const router = useRouter();
  const { sessionId, reviewId, report } = useLocalSearchParams<{ sessionId: string; reviewId?: string; report?: string }>();
  const id = typeof sessionId === "string" ? sessionId : "";
  return <AppealScreen key={JSON.stringify([id, reviewId, report])} id={id} teaching
    reviewId={reviewId} absent={report === "absence"}
    back={() => router.canGoBack() ? router.back() : router.replace("/tutor/schedule")}
    history={() => router.dismissTo({ pathname: "/tutor/schedule", params: { completedId: id } })} />;
}
