import type { SessionSummary } from "@/types/domain";
import { localDate, shortDate } from "../../tutor/utils/tutorDetail";

export function stamp(instant: string, sameDay: string) {
  const ms = Date.parse(instant);
  const clock = new Date(ms + 7 * 3600000).toISOString().slice(11,16);
  const date = localDate(ms);
  return date === localDate(Date.parse(sameDay)) ? clock : clock + " · " + shortDate(date);
}

export function isSessionOverdue(
  s: Pick<SessionSummary, "canCheckIn" | "canCheckOut" | "checkOutClosesAt" | "serverNow">,
  now = s.serverNow ? Date.parse(s.serverNow) : Date.now(),
) {
  return !s.canCheckIn && !s.canCheckOut && !!s.checkOutClosesAt && now > Date.parse(s.checkOutClosesAt);
}

export function sessionBadge(s: SessionSummary) {
  if (s.rejected) return { label: "Đã từ chối", variant: "neutral" } as const;
  switch (s.myStatus ?? s.state) {
    case "cancelled": return { label: "Đã hủy", variant: "danger" } as const;
    case "absence_confirmed": return { label: s.absentMode === "learner" ? "Bạn vắng mặt" : "Gia sư vắng mặt", variant: "warning" } as const;
    case "ended_for_absence": return { label: "Đã báo vắng mặt", variant: "warning" } as const;
    case "completed": return { label: "Đã hoàn thành", variant: "success" } as const;
    case "in_progress":
    default: {
      if (isSessionOverdue(s)) return { label: "Đang xử lý", variant: "warning" } as const;
      if (s.canCheckOut) return { label: "Chờ hoàn tất", variant: "warning" } as const;
      if (s.attendance.find(a => a.userId === s.booking.learnerId)?.status === "checked_in") {
        return { label: "Đã check-in", variant: "primary" } as const;
      }
      return s.myStatus === "in_progress"
        ? { label: "Đang diễn ra", variant: "primary" } as const
        : { label: "Đã xác nhận", variant: "success" } as const;
    }
  }
}
