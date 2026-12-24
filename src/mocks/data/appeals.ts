import type { Appeal, AppealStatus, BookingRequest, LearningSession, Review, TutorProfile } from "@/types/domain";
import { byId, id } from "../utils/mockIds";
import { day, shift } from "../utils/mockClock";

// Past technical incidents describe initial failures; attendance is the final snapshot.
// No outcome is inferred from an appeal's status.
const cases: [number, Appeal["reason"], AppealStatus, string, string?, number?][] = [
  [39, "tutor_absent", "pending", "Tôi đã chờ 25 phút tại lối vào và gọi cho gia sư nhưng chưa liên lạc được."],
  [40, "learner_absent", "approved", "Tôi đã đến đúng điểm hẹn nhưng học viên không tới.", "Đã đối chiếu thời gian và xác nhận học viên vắng mặt."],
  [31, "gps_error", "rejected", "Lần đầu định vị bị lệch sang tòa bên cạnh. Nhờ kiểm tra lại lần thử này.", "Không đủ dữ liệu xác nhận sai lệch."],
  [32, "gps_error", "approved", "Máy báo sai vị trí lúc vào lớp, tôi gửi kèm màn hình định vị.", "Đã xác nhận sự cố định vị."],
  [33, "missed_check_in", "approved", "Tôi quên nhấn vào lớp khi bắt đầu, có xác nhận của người học cùng.", "Đã kiểm tra xác nhận của hai bên."],
  [34, "missed_check_out", "approved", "Tôi quên nhấn kết thúc sau buổi học, nhờ kiểm tra giờ ra.", "Đã đối chiếu giờ kết thúc."],
  [21, "incorrect_review", "rejected", "Nhận xét nhắc tới phần đổi đơn vị mà buổi này không học.", "Chưa có căn cứ kết luận đánh giá nhầm buổi.", 9],
  [26, "incorrect_review", "pending", "Nhờ đối chiếu nội dung nhận xét với phần thực hành trong buổi học.", undefined, 14],
];

export function makeAppeals(sessions: LearningSession[], bookings: BookingRequest[], tutors: TutorProfile[], reviews: Review[]): Appeal[] {
  return cases.map(([n, reason, status, description, decisionReason, review], i): Appeal => {
    const s = byId(sessions, id("session", n));
    const b = byId(bookings, s.bookingId);
    const tutor = byId(tutors, b.tutorId);
    const submittedAt = s.absentMode ? shift(b.startAt, 25) : shift(b.endAt, 45);
    const evidenceId = id("evidence", i + 1);
    const base = {
      id: id("appeal", i + 1), version: "1", sessionId: s.id,
      reporterId: reason === "incorrect_review" || reason === "learner_absent" || n === 32 ? tutor.userId : b.learnerId,
      status, description, submittedAt, decisionReason, decisionDueAt: shift(submittedAt, day),
      decidedAt: status === "pending" ? undefined : shift(submittedAt, 180),
      evidence: [{ id: evidenceId, kind: "image", authorizedUri: "mock://evidence/" + evidenceId }] satisfies Appeal["evidence"],
    };
    if (reason === "incorrect_review" && review) return { ...base, reason, reviewId: byId(reviews, id("review", review)).id };
    if (reason === "incorrect_review") throw new Error("Missing disputed review");
    return { ...base, reason };
  });
}
