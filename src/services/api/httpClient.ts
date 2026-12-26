import type { ServiceError, ServiceErrorCode, ServiceResult } from "@/types/common";
import { clearSessionTokens, getAccessToken } from "./tokenStore";

const REQUEST_TIMEOUT_MS = 45000;
const RETRYABLE_GATEWAY_STATUSES = new Set([502, 503, 504]);

async function wakeServer(baseUrl: string, timeoutMs = 45000): Promise<void> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    await fetch(`${baseUrl}/health`, { method: "GET", signal: controller.signal });
  } catch {
    // Ignore wake errors; retry will surface authoritative result.
  } finally {
    clearTimeout(timer);
  }
}

function extractMessage(body: unknown, status: number): string {
  if (body && typeof body === "object") {
    const obj = body as { detail?: unknown; message?: unknown };
    if (typeof obj.detail === "string" && obj.detail.trim()) return obj.detail;
    if (Array.isArray(obj.detail) && obj.detail[0]?.msg) {
      return String(obj.detail[0].msg);
    }
    if (typeof obj.message === "string" && obj.message.trim()) return obj.message;
  }
  if (status === 401) return "Phiên đăng nhập đã hết hạn hoặc thông tin chưa đúng.";
  if (status === 403) return "Bạn không có quyền thực hiện thao tác này.";
  if (status === 404) return "Không tìm thấy dữ liệu yêu cầu.";
  if (status === 409) return "Dữ liệu bị trùng hoặc đã được xử lý trước đó.";
  return "Không thể xử lý yêu cầu. Vui lòng thử lại.";
}

function mapStatusToCode(status: number, message: string): ServiceErrorCode {
  const low = message.toLowerCase();
  if (status === 401) return "UNAUTHORIZED";
  if (status === 403) {
    if (low.includes("uy tín")) return "REPUTATION_BLOCKED";
    return "FORBIDDEN";
  }
  if (status === 404) return "NOT_FOUND";
  if (status === 409) {
    if (low.includes("đánh giá")) return "ALREADY_REVIEWED";
    if (low.includes("trùng") || low.includes("lịch")) return "SLOT_CONFLICT";
    return "DUPLICATE_BOOKING";
  }
  if (status === 400 || status === 413 || status === 422) {
    if (low.includes("cách điểm hẹn") || low.includes("200m")) return "OUT_OF_RANGE";
    if (low.includes("chưa tới giờ") || low.includes("chờ đủ")) return "TOO_EARLY";
    if (low.includes("đánh giá") && low.includes("đã")) return "ALREADY_REVIEWED";
    if (low.includes("trạng thái") || low.includes("đã kết thúc") || low.includes("đã quá hạn")) {
      return "INVALID_STATE";
    }
    return "VALIDATION_ERROR";
  }
  return "UNKNOWN_ERROR";
}

export function apiError(
  code: ServiceErrorCode,
  message: string,
  retryable = false,
): ServiceResult<never> {
  const error: ServiceError = { code, message, retryable };
  return { ok: false, error };
}

export interface ApiRequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  formData?: FormData | (() => FormData);
  auth?: boolean;
}

async function uploadFormDataXhrOnce<T>(
  url: string,
  method: string,
  headers: Record<string, string>,
  formData: FormData,
  auth: boolean,
): Promise<{ result: ServiceResult<T>; transient: boolean }> {
  return new Promise((resolve) => {
    const xhr = new XMLHttpRequest();
    let settled = false;
    const finish = (outcome: { result: ServiceResult<T>; transient: boolean }) => {
      if (settled) return;
      settled = true;
      clearTimeout(safetyTimer);
      resolve(outcome);
    };
    const safetyTimer = setTimeout(() => {
      finish({
        transient: true,
        result: apiError("NETWORK_ERROR", "Máy chủ phản hồi chậm. Vui lòng thử lại sau giây lát.", true),
      });
      try {
        xhr.abort();
      } catch {
        // Ignore abort errors on already-closed XHR.
      }
    }, REQUEST_TIMEOUT_MS + 3000);

    xhr.open(method, url, true);
    xhr.timeout = REQUEST_TIMEOUT_MS;
    Object.entries(headers).forEach(([key, value]) => {
      xhr.setRequestHeader(key, value);
    });
    xhr.onload = async () => {
      try {
        let data: unknown = null;
        const contentType = xhr.getResponseHeader("content-type") ?? "";
        const raw = xhr.responseText ?? "";
        const trimmed = raw.trim();
        if (contentType.includes("application/json") || trimmed.startsWith("{") || trimmed.startsWith("[")) {
          try {
            data = JSON.parse(raw);
          } catch {
            data = null;
          }
        }
        if (xhr.status === 0) {
          const nativeDetail = typeof __DEV__ !== "undefined" && __DEV__
            ? String((xhr as { _response?: unknown })._response ?? "").trim()
            : "";
          finish({
            transient: true,
            result: apiError(
              "NETWORK_ERROR",
              nativeDetail
                ? `Không kết nối được máy chủ NearEdu (${nativeDetail}).`
                : "Không kết nối được máy chủ NearEdu. Vui lòng kiểm tra mạng.",
              true,
            ),
          });
          return;
        }
        if (xhr.status < 200 || xhr.status >= 300) {
          const message = extractMessage(data, xhr.status);
          if (auth && xhr.status === 401) {
            await clearSessionTokens().catch(() => undefined);
          }
          finish({
            transient: RETRYABLE_GATEWAY_STATUSES.has(xhr.status),
            result: apiError(mapStatusToCode(xhr.status, message), message, xhr.status >= 500),
          });
          return;
        }
        finish({ transient: false, result: { ok: true, data: data as T } });
      } catch {
        finish({
          transient: true,
          result: apiError("NETWORK_ERROR", "Không kết nối được máy chủ NearEdu. Vui lòng kiểm tra mạng.", true),
        });
      }
    };
    xhr.onerror = () => {
      const nativeDetail = typeof __DEV__ !== "undefined" && __DEV__
        ? String((xhr as { _response?: unknown })._response ?? "").trim()
        : "";
      finish({
        transient: true,
        result: apiError(
          "NETWORK_ERROR",
          nativeDetail
            ? `Không kết nối được máy chủ NearEdu (${nativeDetail}).`
            : "Không kết nối được máy chủ NearEdu. Vui lòng kiểm tra mạng.",
          true,
        ),
      });
    };
    xhr.ontimeout = () => {
      finish({
        transient: true,
        result: apiError("NETWORK_ERROR", "Máy chủ phản hồi chậm. Vui lòng thử lại sau giây lát.", true),
      });
    };
    xhr.onabort = () => {
      finish({
        transient: false,
        result: apiError("NETWORK_ERROR", "Yêu cầu tải lên đã bị hủy. Vui lòng thử lại.", true),
      });
    };
    try {
      xhr.send(formData as unknown as XMLHttpRequestBodyInit);
    } catch {
      finish({
        transient: true,
        result: apiError("NETWORK_ERROR", "Không thể gửi tệp lên máy chủ. Vui lòng thử lại.", true),
      });
    }
  });
}

async function fetchJsonOnce<T>(
  url: string,
  method: string,
  headers: Record<string, string>,
  payload: BodyInit | undefined,
  auth: boolean,
): Promise<{ result: ServiceResult<T>; transient: boolean }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      method,
      headers,
      body: payload,
      signal: controller.signal,
    });
    const contentType = response.headers.get("content-type") ?? "";
    const data: unknown = contentType.includes("application/json")
      ? await response.json().catch(() => null)
      : null;

    if (!response.ok) {
      const message = extractMessage(data, response.status);
      if (auth && response.status === 401) {
        await clearSessionTokens();
      }
      return {
        transient: RETRYABLE_GATEWAY_STATUSES.has(response.status),
        result: apiError(mapStatusToCode(response.status, message), message, response.status >= 500),
      };
    }

    return { transient: false, result: { ok: true, data: data as T } };
  } catch (err) {
    const isTimeout = err instanceof Error && err.name === "AbortError";
    const errDetail = typeof __DEV__ !== "undefined" && __DEV__ && err instanceof Error && !isTimeout
      ? err.message
      : "";
    return {
      transient: true,
      result: apiError(
        "NETWORK_ERROR",
        isTimeout
          ? "Máy chủ phản hồi chậm. Vui lòng thử lại sau giây lát."
          : errDetail
            ? `Không kết nối được máy chủ NearEdu (${errDetail}).`
            : "Không kết nối được máy chủ NearEdu. Vui lòng kiểm tra mạng.",
        true,
      ),
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function apiFetch<T>(
  baseUrl: string,
  path: string,
  options: ApiRequestOptions = {},
): Promise<ServiceResult<T>> {
  const { method = "GET", body, formData, auth = true } = options;
  const headers: Record<string, string> = { Accept: "application/json" };

  if (auth) {
    const token = await getAccessToken();
    if (!token) {
      return apiError("UNAUTHORIZED", "Vui lòng đăng nhập lại.");
    }
    headers.Authorization = `Bearer ${token}`;
  }

  const resolveForm = () => (typeof formData === "function" ? formData() : formData);

  // Expo SDK 58's WinterCG fetch throws "Unsupported FormDataPart implementation" for RN { uri } file parts;
  // React Native's XMLHttpRequest delegates FormData directly to native OkHttp/NSURLSession.
  if (formData && typeof XMLHttpRequest !== "undefined") {
    await wakeServer(baseUrl, 45000);
    const first = await uploadFormDataXhrOnce<T>(`${baseUrl}${path}`, method, headers, resolveForm()!, auth);
    if (!first.transient) return first.result;
    await wakeServer(baseUrl, 25000);
    const second = await uploadFormDataXhrOnce<T>(`${baseUrl}${path}`, method, headers, resolveForm()!, auth);
    return second.result;
  }

  let payload: BodyInit | undefined;
  if (formData) {
    await wakeServer(baseUrl, 45000);
    payload = resolveForm();
  } else if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    payload = JSON.stringify(body);
  }

  const first = await fetchJsonOnce<T>(`${baseUrl}${path}`, method, headers, payload, auth);
  if (!first.transient) return first.result;
  await wakeServer(baseUrl, 25000);
  const retryPayload = formData ? resolveForm() : payload;
  const second = await fetchJsonOnce<T>(`${baseUrl}${path}`, method, headers, retryPayload, auth);
  return second.result;
}

export function appendImageToFormData(form: FormData, field: string, uri: string, index = 0): void {
  const clean = uri.split("?")[0] ?? uri;
  const ext = clean.toLowerCase().endsWith(".png")
    ? "png"
    : clean.toLowerCase().endsWith(".webp")
      ? "webp"
      : "jpg";
  const mime = ext === "png" ? "image/png" : ext === "webp" ? "image/webp" : "image/jpeg";
  form.append(field, { uri, name: `${field}-${index + 1}.${ext}`, type: mime } as unknown as Blob);
}
