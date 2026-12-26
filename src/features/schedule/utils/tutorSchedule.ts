import type { SessionSummary } from "../../../types/domain";
import { participantRecord } from "../../session/utils/attendance";
import type { ServiceError } from "../../../types/common";
import type { SessionPage } from "../../../services/contracts/session.contract";

export type TutorTab = "upcoming" | "history";
export type TutorList = { data?: SessionPage; error?: ServiceError; loading?: "more" | "refresh"; failedMore?: boolean };

export function failedList(previous: SessionPage | undefined, error: ServiceError, more: boolean): TutorList {
  const clear = ["UNAUTHORIZED","FORBIDDEN","INVALID_STATE","NOT_FOUND"].includes(error.code);
  return { data: clear ? undefined : previous, error, failedMore: !clear && more };
}

export function tutorBadge(s: SessionSummary) {
  if (s.rejected) return { label: "Đã từ chối", variant: "neutral" } as const;
  switch (s.myStatus ?? s.state) {
    case "completed": return { label: "Đã hoàn thành", variant: "success" } as const;
    case "cancelled": return { label: s.cancellation?.actorMode === "learner" ? "Học viên đã hủy" :
      s.cancellation?.actorMode === "tutor" ? "Bạn đã hủy" : "Đã hủy", variant: "neutral" } as const;
    case "ended_for_absence": return { label: "Đang chờ xử lý", variant: "warning" } as const;
    case "absence_confirmed": return { label: s.absentMode === "learner" ? "Học viên vắng mặt" :
      s.absentMode === "tutor" ? "Gia sư vắng mặt" : "Đã xác nhận vắng", variant: "danger" } as const;
    default:
      if (s.canCheckOut) return { label: "Có thể check-out", variant: "warning" } as const;
      if (s.canCheckIn) return { label: "Có thể check-in", variant: "primary" } as const;
      if (!s.canCheckIn && !s.canCheckOut && !!s.checkOutClosesAt &&
        (s.serverNow ? Date.parse(s.serverNow) : Date.now()) > Date.parse(s.checkOutClosesAt)) {
        return { label: "Đang xử lý", variant: "warning" } as const;
      }
      if (participantRecord(s,"tutor")?.status === "checked_in") return { label: "Đã check-in", variant: "primary" } as const;
      if (s.myStatus === "in_progress") return { label: "Đang diễn ra", variant: "primary" } as const;
      return { label: "Đã xác nhận", variant: "success" } as const;
  }
}
