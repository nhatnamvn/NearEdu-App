import type { Subject, SubjectCategory } from "@/types/domain";
import { id } from "../utils/mockIds";

const catalogue = [
  ["Tiểu học", "Toán Tiểu học", "Tiếng Việt Tiểu học", "Tiếng Anh Tiểu học"],
  ["Trung học cơ sở", "Toán THCS", "Ngữ văn THCS", "Tiếng Anh THCS", "Khoa học tự nhiên THCS", "Tin học THCS"],
  ["Trung học phổ thông", "Toán THPT", "Vật lý THPT", "Hóa học THPT", "Sinh học THPT", "Ngữ văn THPT", "Tiếng Anh THPT", "Tin học THPT"],
  ["Đại học & Lập trình", "Giải tích 1", "Giải tích 2", "Đại số tuyến tính", "Xác suất thống kê", "Toán rời rạc",
    "Nhập môn lập trình", "Lập trình C++", "Lập trình Python", "Cấu trúc dữ liệu và giải thuật", "Cơ sở dữ liệu"],
  ["Ngoại ngữ & Chứng chỉ", "IELTS", "TOEIC", "Tiếng Anh giao tiếp", "Tiếng Nhật", "Tiếng Hàn"],
];

export function makeSubjects() {
  const subjects: Subject[] = [];
  const categories: SubjectCategory[] = catalogue.map(([name, ...names], i) => {
    const category = { id: id("category", i + 1), name };
    for (const subject of names) subjects.push({ id: id("subject", subjects.length + 1), name: subject, category });
    return category;
  });
  return { categories, subjects };
}
