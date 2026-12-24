import type { ActiveMode } from "@/shared/navigation/types";

export type AuthStatus = "booting" | "signedOut" | "authenticating" | "signedIn";

export function destination(status: AuthStatus, mode: ActiveMode, tutorActive: boolean) {
  if (status === "booting") return "index";
  if (status !== "signedIn") return "(auth)";
  if (mode === "tutor" && !tutorActive) return "tutor-setup";
  return mode;
}
