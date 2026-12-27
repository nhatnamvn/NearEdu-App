import type { LearnerLesson, LearnerSchedulePage, ScheduleTab } from "../../../types/domain";
import type { ServiceError } from "../../../types/common";
import { lessonDate } from "../../booking/utils/booking";
import { localDate, shortDate, timeRange } from "../../tutor/utils/tutorDetail";

export function scheduleTab(value: unknown): ScheduleTab {
  return value === "upcoming" || value === "history" ? value : "pending";
}

export function when(row: Pick<LearnerLesson, "startAt" | "endAt" | "durationMinutes">, now: number) {
  const date = localDate(Date.parse(row.startAt));
  const label = date === localDate(now) ? "Hôm nay" : date === localDate(now + 86400000) ? "Ngày mai" : "";
  const day = label ? label + ", " + shortDate(date) : lessonDate(row.startAt);
  return { day, time: timeRange(row).replace("–", " – ") + " · " + row.durationMinutes + " phút" };
}

export function status(row: LearnerLesson, now: number) {
  const s = row.session;
  if (row.status === "pending") return { label: "Chờ xác nhận", variant: "warning",
    hint: Date.parse(row.startAt) <= now ? "Đã qua giờ bắt đầu. Yêu cầu vẫn chờ phản hồi." : undefined } as const;
  if (row.status === "rejected") return { label: "Gia sư từ chối", variant: "danger",
    hint: row.rejectionReason && "Lý do: " + row.rejectionReason } as const;
  if (!s) return { label: "Đã rút yêu cầu", variant: "neutral" } as const;
  switch (s.myStatus) {
    case "completed":
      return { label: "Hoàn thành", variant: "success",
        hint: s.state !== "completed" ? "Bạn đã check-out. Chờ gia sư hoàn tất." : undefined } as const;
    case "cancelled":
      return {
        label: s.cancelledBy === "learner" ? "Đã hủy bởi bạn" :
          s.cancelledBy === "tutor" ? "Gia sư đã hủy" : "Đã hủy",
        variant: "danger",
        hint: s.cancellationCanRespond
          ? "Xin hủy sát giờ · Chờ bạn phản hồi thông cảm (-0,5 hoặc -1 uy tín) trong Xem chi tiết."
          : undefined,
      } as const;
    case "ended_for_absence":
    case "absence_confirmed":
      return { label: s.state === "ended_for_absence" ? "Đã báo vắng mặt" :
        s.absentMode === "learner" ? "Bạn vắng mặt" : "Gia sư vắng mặt", variant: "warning" } as const;
    default:
      if (s.canCheckOut) return { label: "Chờ hoàn tất", variant: "warning", hint: "Đã check-in. Đến giờ check-out." } as const;
      if (s.canCheckIn) return { label: "Có thể check-in", variant: "primary",
        hint: Date.parse(row.endAt) <= now ? "Đã qua giờ dự kiến. Bạn chưa check-in." : "Bạn chưa check-in." } as const;
      if (s.checkOutClosesAt && (s.serverNow ? Date.parse(s.serverNow) : now) > Date.parse(s.checkOutClosesAt)) {
        return {
          label: "Đang xử lý",
          variant: "warning",
          hint: s.attendance.status === "checked_in"
            ? "Đã check-in nhưng quá hạn check-out."
            : "Đã qua giờ học nhưng chưa điểm danh.",
        } as const;
      }
      if (s.attendance.status === "checked_in") return { label: "Đã check-in", variant: "primary" } as const;
      if (s.myStatus === "in_progress") return { label: "Đang diễn ra", variant: "primary" } as const;
      return { label: "Đã xác nhận", variant: "success" } as const;
  }
}

export function actions(row: LearnerLesson) {
  const s = row.session;
  const completed = s?.myStatus === "completed" && !s.absentMode;
  const review = completed && s.state === "completed" ? s.reviewEligibility : undefined;
  return {
    withdraw: row.status === "pending" && !s && !!row.canWithdraw,
    rebook: completed ? { tutorId: row.tutorId, subjectId: row.subjectId } : undefined,
    review: review?.canReview ? s?.id : undefined,
    reviewed: review?.isReviewed ? s?.stars : undefined,
    appeal: s?.canAppeal ? s.id : undefined,
    explore: row.status === "withdrawn" || row.status === "rejected" || s?.state === "cancelled",
  };
}

export type ListState = {
  data?: LearnerSchedulePage;
  loading?: "refresh" | "more";
  error?: ServiceError;
  failedMore?: boolean;
};

// Append only within one viewer's page sequence. Repeated boundary rows keep their newest value.
export function mergePage(previous: LearnerSchedulePage | undefined, page: LearnerSchedulePage) {
  if (previous?.learnerId !== page.learnerId) return page;
  const items = new Map(previous.items.map(item => [item.id, item]));
  for (const item of page.items) items.set(item.id, item);
  return { ...page, items: [...items.values()] };
}

export function requestGate() {
  let current = 0;
  return {
    start() {
      const id = ++current;
      return () => current === id;
    },
    invalidate() { current++; },
  };
}
