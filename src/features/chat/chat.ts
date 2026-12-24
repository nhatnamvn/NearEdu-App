import type { ChatContext, ChatTarget, Conversation } from "../../types/domain";
import type { ActiveMode } from "../../shared/navigation/types";
import { localDate, shortDate } from "../tutor/utils/tutorDetail";

export type Entry = ChatTarget | { conversationId: string };
export function entryFrom(params: Record<string, unknown>): Entry | undefined {
  const { conversationId, tutorId, bookingId } = params;
  const ids = [conversationId,tutorId,bookingId].filter(v => v !== undefined);
  if (ids.length !== 1 || typeof ids[0] !== "string" || !ids[0].trim()) return;
  if (typeof conversationId === "string") return { conversationId };
  if (typeof tutorId === "string") return { tutorId };
  if (typeof bookingId === "string") return { bookingId };
}
export const peer = (data: ChatContext, mode: ActiveMode) => data.participants[mode === "learner" ? 1 : 0];
export const preview = (data: Conversation, mode: ActiveMode) =>
  (data.lastSenderId && data.lastSenderId !== peer(data,mode).userId ? "Bạn: " : "") + (data.lastMessageText ?? "");
export const clock = (iso: string) => new Date(Date.parse(iso) + 7 * 3600000).toISOString().slice(11,16);
export const dateKey = (iso: string) => localDate(Date.parse(iso));
export function dayLabel(iso: string, now = Date.now()) {
  const date = dateKey(iso);
  if (date === localDate(now)) return "Hôm nay";
  if (date === localDate(now - 86400000)) return "Hôm qua";
  if (date === localDate(now + 86400000)) return "Ngày mai";
  return shortDate(date);
}
export function distinct<T extends { id: string }>(items: readonly T[]) {
  return Array.from(new Map(items.map(item => [item.id,item])).values());
}
export const badge = (n: number) => n > 99 ? "99+" : n || undefined;
export function sessionPath(mode: ActiveMode) {
  return mode === "learner" ? "/sessions/[sessionId]" : "/tutor-sessions/[sessionId]";
}
export function afterSend(current: string, submitted: string) {
  return current.startsWith(submitted) ? current.slice(submitted.length) : current;
}
