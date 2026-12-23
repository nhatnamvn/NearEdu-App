import type { Account, LearnerProfile, ReputationSummary } from "@/types/domain";
import { id } from "../utils/mockIds";

const names = [
  "Lưu Nhật Nam", "Nguyễn Minh Quân", "Phạm Đức Anh", "Trần Quốc Bảo", "Nguyễn Minh Anh",
  "Trần Ngọc Mai", "Bùi Minh Tâm", "Lê Thảo Nguyên", "Đặng Gia Hân", "Vũ Thanh Sơn",
  "Trịnh Bảo Châu", "Ngô Quang Huy", "Phan Tuệ Lâm", "Đỗ Anh Thư", "Huỳnh Gia Bảo",
  "Lý Ngọc Trâm", "Cao Khánh Linh", "Trương Hải Đăng", "Võ Hoài An", "Nguyễn Thùy Dương",
  "Lê Hoàng Long", "Phạm Minh Khang", "Đào Hồng Phúc", "Trần Như Ý", "Mai Tú Anh",
  "Phùng Hoàng Ân", "Hồ Phương Uyên", "Nguyễn Đức Trí", "Lâm Kim Ngân", "Bùi Quỳnh Chi",
  "Tạ Đình Phong", "Lê Thanh Hà", "Võ Hữu Lộc", "Phạm Bích Ngọc", "Trương Đan Vy",
  "Vương Minh Tùng", "Trần Hạ Vy", "Lê Trọng Nghĩa", "Tô Khánh An", "Hà Gia Minh",
];

export function makeAccounts(): Account[] {
  return names.map((fullName, i) => ({
    id: id("user", i + 1), fullName, version: "1",
    email: (i ? id("user", i + 1) : "nhatnam") + "@example.com",
    phone: "09•• ••• " + String(i + 1).padStart(3, "0"),
  }));
}

export function makeLearners(accounts: Account[], scores: ReputationSummary<"learner">[]): LearnerProfile[] {
  return accounts.map(account => ({ account, learnerReputation: scores.find(s => s.userId === account.id) }));
}
