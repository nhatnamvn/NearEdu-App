import type { Account, ReputationSummary, TutorProfile, TutorVerification } from "@/types/domain";
import { id } from "../utils/mockIds";
import { day, shift } from "../utils/mockClock";

const schools = [
  "Đại học Công nghệ Thông tin", "Đại học Bách khoa", "Đại học Khoa học Tự nhiên",
  "Đại học Kinh tế - Luật", "Đại học Quốc tế", "Đại học Sư phạm Kỹ thuật TP.HCM", "Đại học Sư phạm TP.HCM",
];

// School index, major, year, experience, hourly fee, area, subject numbers and introduction.
const roster: [number, string, number, string, number, number, number[], string][] = [
  [0, "Kỹ thuật phần mềm", 3, "Hai năm kèm nhóm nhỏ", 120000, 3, [16,22,9], "Mình nhận dạy ở Làng Đại học Thủ Đức. Mình thích dùng hình vẽ để giải thích giới hạn và cùng bạn gỡ từng lỗi C++."],
  [1, "Kỹ thuật cơ khí", 4, "Trợ giảng câu lạc bộ Toán", 160000, 4, [16,17,10], "Mình giúp bạn nối lại kiến thức lượng giác trước khi chuyển sang đạo hàm và tích phân."],
  [2, "Toán học", 3, "Hai khóa luyện thi tốt nghiệp", 135000, 5, [9,16,18,19], "Mình bắt đầu bằng vài bài ngắn để tìm phần kiến thức còn hổng rồi mới tăng độ khó."],
  [6, "Sư phạm Toán học", 4, "Ba năm dạy kèm", 140000, 11, [4,9,18], "Mỗi tuần mình dành một buổi chữa đề, ghi lại lỗi hay gặp và cách tự kiểm tra đáp án."],
  [0, "Khoa học máy tính", 2, "Hướng dẫn tân sinh viên", 100000, 1, [21,22,24], "Mình dạy C++ từ cách chạy chương trình đầu tiên. Bạn sẽ tự viết và chạy thử ngay trong buổi học."],
  [4, "Ngôn ngữ Anh", 4, "Hai năm hướng dẫn IELTS", 180000, 2, [26,27,28], "Mình cùng bạn thu âm bài nói, nghe lại và sửa từng âm khó. Phần viết có nhận xét theo từng đoạn."],
  [5, "Công nghệ thông tin", 3, "Một năm dạy lập trình căn bản", 125000, 12, [8,15,21,22,23], "Mình hướng dẫn người mới học C++ bằng các bài toán nhỏ như tính tiền và sắp xếp danh sách."],
  [4, "Quản trị kinh doanh", 3, "Điều phối nhóm luyện nói IELTS", 170000, 7, [14,26,28], "Mình tập trung vào phản xạ nói tự nhiên và cách lên ý cho từng dạng câu hỏi IELTS."],
  [6, "Giáo dục Tiểu học", 3, "Thực tập tại trường tiểu học", 80000, 9, [1,2,3], "Mình dùng thẻ từ, que tính và truyện ngắn để các em chủ động đọc và làm toán."],
  [2, "Vật lý học", 4, "Hai năm ôn thi khối A", 150000, 10, [7,9,10], "Mình minh họa lực và chuyển động bằng những vật dụng quen thuộc trước khi viết công thức."],
  [6, "Sư phạm Hóa học", 3, "Một năm hỗ trợ học sinh lớp 9", 110000, 8, [7,11], "Mình hướng dẫn cân bằng phản ứng theo từng bước và ôn lại cách đổi đơn vị."],
  [0, "Hệ thống thông tin", 4, "Hướng dẫn đồ án sinh viên", 175000, 13, [23,24,25], "Mình cùng bạn thiết kế dữ liệu và luyện truy vấn từ các bài toán quản lý nhỏ."],
  [6, "Sư phạm Ngữ văn", 4, "Hai năm chữa bài nghị luận", 130000, 14, [2,5,13], "Mình góp ý trực tiếp trên bài viết, từ cách dẫn chứng đến liên kết giữa các đoạn."],
  [2, "Sinh học", 3, "Một năm phụ trách nhóm ôn Sinh", 115000, 15, [7,11,12], "Mình dùng sơ đồ để hệ thống hóa phần di truyền và các quá trình sinh học."],
  [3, "Kinh tế học", 4, "Kèm sinh viên năm nhất", 145000, 16, [16,18,19], "Mình giảng xác suất qua ví dụ khảo sát thực tế và hướng dẫn kiểm tra kết quả bằng bảng tính."],
  [6, "Ngôn ngữ Nhật", 3, "Một năm luyện giao tiếp", 155000, 17, [28,29], "Mình kèm tiếng Nhật sơ cấp và giao tiếp tiếng Anh qua các tình huống ở trường."],
  [6, "Ngôn ngữ Hàn Quốc", 4, "Hai năm hỗ trợ câu lạc bộ ngoại ngữ", 165000, 18, [28,30], "Mình hướng dẫn phát âm tiếng Hàn từ bảng chữ cái và luyện hội thoại song ngữ theo chủ đề."],
  [0, "Kỹ thuật máy tính", 4, "Ba năm hướng dẫn thi lập trình", 200000, 19, [15,20,22,24], "Mình phân tích cách chọn cấu trúc dữ liệu, chi phí bộ nhớ và thời gian chạy."],
  [6, "Sư phạm tiếng Anh", 2, "Sáu tháng dạy thiếu nhi", 95000, 20, [3,6,14], "Mình giúp học sinh nhớ từ qua câu chuyện, sau đó luyện đặt câu bằng chính những từ vừa học."],
  [1, "Kỹ thuật điện", 3, "Một năm phụ đạo đại cương", 150000, 4, [10,16,17], "Mình giải thích ý nghĩa vật lý của các phép tính và hướng dẫn trình bày bài thi tự luận."],
  [3, "Kinh doanh quốc tế", 4, "Hai khóa ôn TOEIC", 180000, 21, [27,28], "Mình luyện nghe theo từng nhóm câu hỏi và chữa kỹ các bẫy từ vựng thường gặp."],
  [2, "Khoa học dữ liệu", 4, "Ba năm kèm thống kê ứng dụng", 250000, 22, [19,20,23,25], "Mình kết hợp mô hình xác suất với bài thực hành Python để bạn hiểu cách đọc kết quả."],
  [5, "Sư phạm tiếng Anh", 3, "Hai học kỳ dạy nhóm cuối tuần", 120000, 23, [6,14,27], "Cuối tuần mình ôn ngữ pháp qua các đoạn đọc ngắn, chú trọng cách chia thì trong ngữ cảnh."],
  [0, "Mạng máy tính", 2, "Hỗ trợ nhóm tự học", 100000, 8, [8,21,23], "Mình hướng dẫn tư duy thuật toán bằng lưu đồ và các bài thực hành Python cơ bản."],
];

export function makeTutors(accounts: Account[], scores: ReputationSummary<"tutor">[], now: string) {
  return roster.map(([school, major, studyYear, experience, hourlyRateVnd, area, subjects, intro], i) => ({
    id: id("tutor", i + 1), userId: accounts[i].id, school: schools[school], major,
    bio: `Sinh viên năm ${studyYear}. ${experience}. ${intro}`,
    hourlyRateVnd, subjectIds: subjects.map(n => id("subject", n)), areaId: id("area", area),
    accepting: i !== 23, activatedAt: shift(now, (i === 22 ? -2 : -120) * day), version: "1", tutorReputation: scores[i],
  } satisfies TutorProfile));
}

export function makeVerifications(tutors: TutorProfile[], now: string): TutorVerification[] {
  const reasons = ["Ảnh thẻ sinh viên bị mờ.", "Không nhìn rõ tên trường.", "Một phần thông tin trên thẻ bị che khuất."];
  return tutors.slice(0, 22).map((t, i) => {
    const status = i < 14 ? "approved" : i < 19 ? "pending" : "rejected";
    const submittedAt = shift(now, status === "pending" ? -35 * i : -(30 + i) * day);
    return {
      id: id("verification", i + 1), tutorId: t.id, version: "1", status, submittedAt,
      documents: [{ id: id("document", i + 1), kind: "student_card" }],
      decidedAt: status === "pending" ? undefined : shift(submittedAt, 720),
      rejectionReason: status === "rejected" ? reasons[i - 19] : undefined,
    };
  });
}
