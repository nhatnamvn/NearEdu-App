import type { ServiceResponse } from "@/types/common";
import type {
  Account,
  AuthSession,
  GoogleInput,
  GoogleResult,
  ForgotPasswordInput,
  LoginInput,
  OtpChallenge,
  RegisterInput,
  ResendOtpInput,
  ResetPasswordInput,
  VerifyOtpInput,
  VerifyOtpResult,
} from "@/types/domain";

export interface AuthService {
  login(input: LoginInput): ServiceResponse<AuthSession>;
  register(input: RegisterInput): ServiceResponse<OtpChallenge>;
  verifyOtp(input: VerifyOtpInput): ServiceResponse<VerifyOtpResult>;
  resendOtp(input: ResendOtpInput): ServiceResponse<OtpChallenge>;
  forgotPassword(input: ForgotPasswordInput): ServiceResponse<OtpChallenge>;
  resetPassword(input: ResetPasswordInput): ServiceResponse<void>;
  getCurrentAccount(): ServiceResponse<Account>;
  logout(): ServiceResponse<void>;
  google(input: GoogleInput): ServiceResponse<GoogleResult>;
}
