import type { ServiceError } from "@/types/common";
import type { OtpChallenge } from "@/types/domain";

export const digits = (text: string) => text.replace(/\D/g, "").slice(0, 6);
export const phoneNumber = (text: string) => text.replace(/\s/g, "");
export const maskedPhone = (phone: string) => phone.slice(0, 3) + " ••• " + phone.slice(-3);
export const required = (s: string) => s.trim() ? undefined : "Vui lòng nhập thông tin này.";
export const emailError = (s: string) => /^\S+@[^\s@]+\.[^\s@]+$/.test(s.trim()) && s.split("@").length === 2
  ? undefined : "Vui lòng nhập email hợp lệ.";
export const phoneError = (s: string) => /^\+?\d+$/.test(phoneNumber(s)) ? undefined : "Vui lòng nhập số điện thoại hợp lệ.";
export const confirmation = (a: string, b: string) => required(b) ?? (a !== b ? "Mật khẩu xác nhận không khớp." : undefined);
export const otpError = (s: string) => /^\d{6}$/.test(s) ? undefined : "Vui lòng nhập đủ 6 chữ số.";
export const loginError = (error: ServiceError) => ["UNAUTHORIZED","NOT_FOUND"].includes(error.code)
  ? "Email hoặc mật khẩu không đúng." : error.message;

export function timing(challenge: OtpChallenge | undefined, now: number) {
  const seconds = challenge?.resendAt ? Math.max(0, Math.ceil((Date.parse(challenge.resendAt) - now) / 1000)) : 0;
  return {
    expired: !!challenge?.expiresAt && Date.parse(challenge.expiresAt) <= now,
    seconds,
    countdown: [Math.floor(seconds / 60), seconds % 60].map(v => String(v).padStart(2, "0")).join(":"),
  };
}

let sequence = 0;
export const requestId = () => "auth-" + Date.now() + "-" + ++sequence;
