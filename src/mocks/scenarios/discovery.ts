import type { Coordinates, PublicLocation, TutorRecommendation, TutorSummary } from "@/types/domain";
import { id } from "../utils/mockIds";
import { distanceM, north } from "../data/locations";

export function areaAndRate(t: TutorSummary) {
  return { description: t.location.label + " · " + t.hourlyRateVnd.toLocaleString("vi-VN") + "đ/giờ" };
}

export function discoveryScenarios(summaries: TutorSummary[], areas: PublicLocation[], center: Coordinates) {
  const dorm = areas[1].approximatePoint;
  const plans: [string, number, number[], string][] = [
    ["Củng cố Giải tích 1 vào tối thứ Ba và thứ Năm", 16, [2,3], "Có lịch rảnh 18–21 giờ cả tối thứ Ba và thứ Năm."],
    ["Ôn Toán THPT dưới 150.000 đồng mỗi giờ", 9, [3,4], "Nhận ôn Toán THPT với học phí dưới ngân sách."],
    ["Bắt đầu học C++", 22, [5,7], "Hướng dẫn lập trình từ những bài thực hành đầu tiên."],
    ["Luyện IELTS gần KTX Khu B", 26, [6,8], "Dạy IELTS trong bán kính 2 km từ KTX Khu B."],
  ];
  const recommendations = plans.map(([goal, subject, teachers, reason]) => ({
    goal, subjectId: id("subject", subject),
    matches: teachers.map((n): TutorRecommendation => {
      const t = summaries.find(row => row.tutorId === id("tutor", n));
      if (!t) throw new Error("Unknown recommendation");
      return { tutorId: t.tutorId, reasons: [{ description: reason }, areaAndRate(t)] };
    }),
  }));
  // Simulated search origins around one real dataset tutor, without inventing extra tutors.
  const anchor = summaries[0];
  const radiusCases = [1500,3500,7500,11000].map(meters => {
    const origin = north(anchor.location.approximatePoint, meters);
    return { center: origin, tutorId: anchor.tutorId, distanceM: distanceM(origin, anchor.location.approximatePoint) };
  });
  return { recommendations, radiusCases, dorm, center };
}
