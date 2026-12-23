import type { OtpChallenge } from "@/types/domain";
import { shift } from "../utils/mockClock";

// UI challenges only. No reusable credentials, tokens or SMS codes.
export function authFixtures(now: string) {
  return [
    { id: "otp-registration", purpose: "registration", expiresAt: shift(now, 5), resendAt: shift(now, 1) },
    { id: "otp-recovery", purpose: "password_reset", expiresAt: shift(now, -1), resendAt: shift(now, -4) },
  ] satisfies OtpChallenge[];
}
