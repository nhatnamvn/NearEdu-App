import type { MutationInput, PaginationParams, ServiceErrorCode, Versioned } from "../../types/common";
import type { Coordinates } from "../../types/domain";

const messages: Record<ServiceErrorCode, string> = {
  NETWORK_ERROR: "Kết nối bị gián đoạn.",
  OFFLINE: "Thiết bị đang ngoại tuyến.",
  UNAUTHORIZED: "Vui lòng đăng nhập lại.",
  FORBIDDEN: "Bạn không có quyền thực hiện thao tác này.",
  VALIDATION_ERROR: "Dữ liệu chưa hợp lệ.",
  NOT_FOUND: "Không tìm thấy dữ liệu.",
  DUPLICATE_BOOKING: "Bạn đã gửi yêu cầu cho gia sư này vào cùng khung giờ.",
  PRICE_CHANGED: "Học phí đã thay đổi. Vui lòng kiểm tra giá mới và xác nhận lại.",
  SLOT_CONFLICT: "Khung giờ này không còn trống.",
  INVALID_STATE: "Trạng thái đã thay đổi. Vui lòng tải lại.",
  REPUTATION_BLOCKED: "Uy tín hiện tại không cho phép thao tác này.",
  ALREADY_REVIEWED: "Buổi học đã được đánh giá.",
  OUT_OF_RANGE: "Bạn cần ở cách điểm hẹn dưới 200 m.",
  TOO_EARLY: "Chưa đến thời gian thực hiện.",
  UNKNOWN_ERROR: "Có lỗi xảy ra trong dịch vụ mô phỏng.",
};

export class MockError extends Error {
  constructor(readonly code: ServiceErrorCode, message = messages[code], readonly field?: string) {
    super(message);
  }
}

export function ensure(condition: unknown, code: ServiceErrorCode = "VALIDATION_ERROR", message?: string): asserts condition {
  if (!condition) throw new MockError(code, message);
}

export function found<T>(value: T | undefined): T {
  ensure(value !== undefined, "NOT_FOUND");
  return value;
}

export function get<T extends { id: string }>(rows: readonly T[], id: string) {
  return found(rows.find(row => row.id === id));
}

export function revision(input: MutationInput, current?: Versioned) {
  ensure(input.expectedVersion === undefined || input.expectedVersion === current?.version, "INVALID_STATE");
  return String(Number(current?.version ?? 0) + 1);
}

export function page<T>(rows: T[], params: PaginationParams = {}) {
  const { cursor = "0", limit = Math.max(rows.length, 1) } = params;
  const offset = Number(cursor);
  ensure(/^\d+$/.test(cursor) && Number.isSafeInteger(offset) && Number.isSafeInteger(limit) && limit > 0);
  return { items: rows.slice(offset, offset + limit), nextCursor: offset + limit < rows.length ? String(offset + limit) : null };
}

export function fold(text: string) {
  return text.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d");
}

export function validPoint(p: Coordinates) {
  return p && Number.isFinite(p.latitude) && Number.isFinite(p.longitude) &&
    Math.abs(p.latitude) <= 90 && Math.abs(p.longitude) <= 180;
}
