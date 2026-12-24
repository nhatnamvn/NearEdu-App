import type { SessionSummary } from "@/types/domain";
import { localDate, shortDate } from "../../tutor/utils/tutorDetail";

export function stamp(instant: string, sameDay: string) {
  const ms = Date.parse(instant);
  const clock = new Date(ms + 7 * 3600000).toISOString().slice(11,16);
  const date = localDate(ms);
  return date === localDate(Date.parse(sameDay)) ? clock : clock + " · " + shortDate(date);
}

export function sessionBadge(s: SessionSummary) {
  switch (s.myStatus ?? s.state) {
    case "cancelled": return { label: "Đã hủy", variant: "danger" } as const;
    case "absence_confirmed": return { label: s.absentMode === "learner" ? "Bạn vắng mặt" : "Gia sư vắng mặt", variant: "warning" } as const;
    case "ended_for_absence": return { label: "Đã báo vắng mặt", variant: "warning" } as const;
    case "completed": return { label: "Đã hoàn thành", variant: "success" } as const;
    case "in_progress": return { label: "Đang diễn ra", variant: "primary" } as const;
    default: return { label: "Đã xác nhận", variant: "success" } as const;
  }
}
