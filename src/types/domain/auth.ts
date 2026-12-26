import type { ActiveMode } from "../../shared/navigation/types";
import type { EntityId, ISODateTime, MutationInput } from "../common";

export interface AuthSession {
  userId: EntityId;
  accessToken: string;
  refreshToken?: string;
  expiresAt?: ISODateTime;
  activeMode?: ActiveMode;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface RegisterInput extends LoginInput, MutationInput {
  phone: string;
  fullName: string;
  initialMode?: ActiveMode;
}

export interface OtpChallenge {
  readonly id: EntityId;
  purpose: "registration" | "password_reset" | "google_registration";
  expiresAt?: ISODateTime;
  resendAt?: ISODateTime;
}

export interface ResendOtpInput extends MutationInput {
  challengeId: EntityId;
}

export interface VerifyOtpInput extends ResendOtpInput {
  /** Six SMS digits, including leading zeros. */
  otp: string;
}

export interface ForgotPasswordInput extends MutationInput {
  phone: string;
}

export interface ResetPasswordInput extends MutationInput {
  challengeId: EntityId;
  resetProof: string;
  newPassword: string;
}

// Only registration establishes a session. Recovery authorizes one password change.
export type VerifyOtpResult =
  | { purpose: "registration"; session: AuthSession; initialMode: ActiveMode }
  | { purpose: "password_reset"; challengeId: EntityId; resetProof: string };

// One provider exchange. The UI never supplies an email, account ID or verification flag.
export type GoogleIdentity = {
  provider: "google";
  subject: string;
  fullName: string;
  email: string;
  avatarUrl?: string;
};
export type GoogleInput = MutationInput & { flowId: string } & (
  | { action: "exchange" }
  | { action: "phone"; phone: string }
  | { action: "verify"; challengeId: string; otp: string }
  | { action: "resend"; challengeId: string }
  | { action: "change" }
  | { action: "complete"; initialMode: ActiveMode }
  | { action: "link"; password: string; confirm: true }
);
export type GoogleResult =
  | { stage: "phone" | "link"; identity: GoogleIdentity }
  | { stage: "otp"; challenge: OtpChallenge; maskedPhone: string }
  | { stage: "role" }
  | { stage: "signedIn"; session: AuthSession; mode: ActiveMode };
