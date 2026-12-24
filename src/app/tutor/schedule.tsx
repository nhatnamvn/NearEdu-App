import { useLocalSearchParams } from "expo-router";
import TutorScheduleScreen from "@/features/schedule/screens/TutorScheduleScreen";

export default function Screen() {
  const { acceptedId, completedId } = useLocalSearchParams<{ acceptedId?: string; completedId?: string }>();
  return <TutorScheduleScreen key={completedId ? "history-" + completedId : acceptedId} history={!!completedId} />;
}
