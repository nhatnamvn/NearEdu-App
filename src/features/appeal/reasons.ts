import type { AppealType } from "@/types/domain";

export const reasonLabels: Record<AppealType, string> = {
  missed_check_in: "Lỗi Check-in/out",
  missed_check_out: "Lỗi Check-in/out",
  gps_error: "Lỗi GPS",
  tutor_absent: "Gia sư vắng mặt",
  learner_absent: "Học viên vắng mặt",
  incorrect_review: "Kháng cáo đánh giá",
};

export const appealStatus = { pending: "Chờ xét duyệt", approved: "Được chấp thuận", rejected: "Bị từ chối" };
