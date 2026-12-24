import { router } from "expo-router";
import type { Entry } from "./chat";

export const openChat = (params: Entry) => router.push({ pathname: "/chat", params });
export const messageTutor = (tutorId: string) => openChat({ tutorId });
export const messageBooking = (bookingId: string) => openChat({ bookingId });
