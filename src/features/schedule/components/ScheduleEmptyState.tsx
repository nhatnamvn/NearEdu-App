import { useColors } from "@/shared/theme/ThemeProvider";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Button, EmptyState } from "@/shared/components";
import type { ScheduleTab } from "@/types/domain";

const copy = {
  pending: { title: "Chưa có yêu cầu chờ xác nhận", icon: "hourglass-outline",
    description: "Các yêu cầu đặt lịch chưa được gia sư phản hồi sẽ xuất hiện tại đây." },
  upcoming: { title: "Chưa có buổi học sắp tới", icon: "calendar-outline",
    description: "Tìm gia sư phù hợp để bắt đầu buổi học đầu tiên." },
  history: { title: "Chưa có lịch sử học tập", icon: "time-outline",
    description: "Các buổi học đã kết thúc sẽ được lưu tại đây." },
} as const;

export function ScheduleEmptyState({ tab, explore }: { tab: ScheduleTab; explore: () => void }) {
  const colors = useColors();
  const { title, description, icon } = copy[tab];
  return <EmptyState variant="fullscreen" title={title} description={description}
    icon={<Ionicons name={icon} size={32} color={colors.primary} />}
    action={tab !== "history" && <Button title="Khám phá gia sư" onPress={explore} />} />;
}
