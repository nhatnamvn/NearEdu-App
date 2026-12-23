import type { ActiveMode } from "@/shared/navigation/types";
import type { Appeal, AppNotification, BookingRequest, CancellationRequest, LearningSession,
  NotificationTarget, Review, TutorProfile, TutorVerification } from "@/types/domain";
import { byId, id } from "../utils/mockIds";
import { shift } from "../utils/mockClock";

export function makeNotifications(tutors: TutorProfile[], bookings: BookingRequest[], sessions: LearningSession[],
  cancellations: CancellationRequest[], appeals: Appeal[], reviews: Review[], verifications: TutorVerification[]) {
  const rows: AppNotification[] = [];
  function add(recipientId: string, mode: ActiveMode, title: string, createdAt: string, link: NotificationTarget) {
    const n = rows.length + 1;
    const base = { ...link, recipientId, mode, title, createdAt, version: "1", id: id("notification", n) };
    rows.push(n % 3 === 1 || (link.kind === "cancellation" && link.actions?.includes("forgiven"))
      ? { ...base, readStatus: "unread" }
      : { ...base, readStatus: "read", readAt: shift(createdAt, 5) });
  }

  for (const b of bookings) {
    const link: NotificationTarget = { kind: "booking", target: { bookingId: b.id } };
    if (b.status === "pending") add(byId(tutors, b.tutorId).userId, "tutor", "Có yêu cầu dạy mới", b.createdAt, link);
    if (b.status === "rejected") add(b.learnerId, "learner", "Yêu cầu đặt lịch bị từ chối", shift(b.createdAt, 45), link);
  }
  for (const s of sessions.slice(0, 10)) {
    const b = byId(bookings, s.bookingId);
    add(b.learnerId, "learner", "Gia sư đã nhận lịch", shift(b.createdAt, 15),
      { kind: "session", target: { sessionId: s.id } });
  }
  for (const c of cancellations) {
    const b = byId(bookings, byId(sessions, c.sessionId).bookingId);
    const target = { cancellationId: c.id, sessionId: c.sessionId };
    const users = { learner: b.learnerId, tutor: byId(tutors, b.tutorId).userId };
    const other = c.actorMode === "learner" ? "tutor" : "learner";
    add(users[other], other, "Buổi học đã hủy", c.requestedAt, { kind: "session", target: { sessionId: c.sessionId } });
    if (c.reason) add(users[other], other, "Đối phương xin thông cảm vì hủy sát giờ", c.requestedAt,
      { kind: "cancellation", target, actions: c.canRespond ? ["forgiven", "not_forgiven"] : ["open"] });
    if (c.respondedAt) add(users[c.actorMode], c.actorMode,
      c.response === "forgiven" ? "Đối phương đã thông cảm" : "Đối phương không đồng ý thông cảm",
      c.respondedAt, { kind: "cancellation", target, actions: ["open"] });
  }
  for (const a of appeals) {
    if (!a.decidedAt) continue;
    const b = byId(bookings, byId(sessions, a.sessionId).bookingId);
    add(a.reporterId, a.reporterId === b.learnerId ? "learner" : "tutor",
      a.status === "approved" ? "Kháng cáo được duyệt" : "Kháng cáo bị từ chối", a.decidedAt,
      { kind: "appeal", target: { appealId: a.id } });
  }
  for (const r of reviews.slice(0, 5)) {
    add(byId(tutors, r.tutorId).userId, "tutor", "Bạn vừa nhận đánh giá mới", r.createdAt,
      { kind: "review", target: { reviewId: r.id, sessionId: r.sessionId } });
  }
  for (const v of [verifications[0], ...verifications.filter(v => v.status === "rejected")]) {
    if (v.decidedAt) add(byId(tutors, v.tutorId).userId, "tutor",
      v.status === "approved" ? "Hồ sơ đã được xác minh" : "Hồ sơ xác minh bị từ chối", v.decidedAt,
      { kind: "verification", target: { verificationId: v.id } });
  }
  return rows.sort((a,b) => b.createdAt.localeCompare(a.createdAt));
}
