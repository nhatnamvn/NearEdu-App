import type { BookingRequest, LearningSession, Review, ReviewStars, ReviewSummary } from "@/types/domain";
import { byId, id } from "../utils/mockIds";
import { shift } from "../utils/mockClock";

const feedback: [ReviewStars, string][] = [
  [5, "Cách vẽ đồ thị giúp mình nhìn ra giới hạn rất nhanh."],
  [4, "Chữa lỗi kỹ, mình mong có thêm thời gian tự viết chương trình."],
  [5, "Mình đã biết cách phân tích đề trước khi bấm máy."],
  [4, "Ví dụ dễ theo dõi, phần cuối hơi nhanh."],
  [5, "Mình hiểu vì sao cần kiểm tra điều kiện của nghiệm."],
  [5, "Bài tập vừa sức, có gợi ý khi mình bí."],
  [4, "Bạn sửa phát âm rất cụ thể. Mình muốn luyện nói thêm một chút."],
  [5, "Em nhà mình thích cách học qua thẻ từ."],
  [3, "Giải đúng nhưng mình cần giải thích kỹ hơn bước đổi đơn vị."],
  [5, "Cách tách bài toán thành từng phần giúp mình tự làm được bài cuối."],
  [4, "Có ôn lại kiến thức nền trước khi giải đề."],
  [5, "Mình được sửa các lỗi thường lặp lại khi nói."],
  [4, "Chạy thử từng ví dụ nên mình nhớ bài lâu hơn."],
  [3, "Mình muốn dành thêm thời gian cho bài tập thay vì chép công thức."],
  [5, "Bạn chỉ rõ cách triển khai ý và sửa từng đoạn văn."],
  [5, "Sơ đồ tổng hợp rất dễ nhớ."],
  [4, "Phần ví dụ thực tế khá hay, cần thêm bài tự luyện."],
  [5, "Không khí thoải mái, mình tự tin nói hơn hẳn."],
];

export function makeReviews(sessions: LearningSession[], bookings: BookingRequest[]): Review[] {
  const completed = sessions.filter(s => s.state === "completed");
  return feedback.map(([stars, comment], i) => {
    const session = completed[i];
    const b = byId(bookings, session.bookingId);
    return { id: id("review", i + 1), sessionId: session.id, learnerId: b.learnerId, tutorId: b.tutorId,
      version: "1", stars, comment, createdAt: shift(b.endAt, 15), canAppeal: false };
  });
}

export function ratingFor(tutorId: string, reviews: Review[]): ReviewSummary {
  const ratings = reviews.filter(r => r.tutorId === tutorId);
  return { ratingCount: ratings.length, ratingAverage: ratings.length
    ? ratings.reduce((total, r) => total + r.stars, 0) / ratings.length : null };
}
