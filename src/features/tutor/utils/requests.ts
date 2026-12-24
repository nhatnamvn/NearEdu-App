import type { ServiceError } from "../../../types/common";
import type { AcceptanceBlock, TeachingRequest, TeachingRequestPage } from "../../../types/domain";

const hints: Record<AcceptanceBlock, string> = {
  paused: "Bật nhận lớp để chấp nhận yêu cầu này.",
  past: "Đã qua giờ bắt đầu.",
  restricted: "Chưa đủ điều kiện nhận lớp.",
  subject: "Bạn không còn nhận dạy môn này.",
  conflict: "Khung giờ này không còn trống. Hãy kiểm tra lịch rảnh hoặc từ chối yêu cầu.",
  invalid: "Thông tin đặt lịch không hợp lệ.",
};

export function blockMessage(row: TeachingRequest, now: number) {
  if (Date.parse(row.startAt) <= now) return hints.past;
  return row.blockedBy ? hints[row.blockedBy] : undefined;
}

export function requestError(error: ServiceError) {
  switch (error.code) {
    case "SLOT_CONFLICT": return hints.conflict;
    case "INVALID_STATE":
    case "NOT_FOUND": return "Yêu cầu không còn khả dụng hoặc đã được xử lý.";
    case "REPUTATION_BLOCKED": return hints.restricted;
    case "VALIDATION_ERROR": return "Môn học hoặc thông tin đặt lịch không còn hợp lệ.";
    case "FORBIDDEN": return "Bạn không có quyền xử lý yêu cầu này.";
    case "UNAUTHORIZED": return "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.";
    case "OFFLINE": return "Bạn đang ngoại tuyến. Hãy kết nối mạng và thử lại.";
    default: return "Kết nối bị gián đoạn. Vui lòng thử lại.";
  }
}

export function afterDecision(page: TeachingRequestPage, id: string) {
  if (!page.items.some(row => row.id === id)) return page;
  return { ...page, items: page.items.filter(row => row.id !== id),
    counts: { ...page.counts, pending: page.counts.pending - 1 } };
}
