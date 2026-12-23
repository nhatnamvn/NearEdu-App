import type { AuthService } from "../../services/contracts";
import type { GoogleResult, OtpChallenge } from "../../types/domain";
import type { ActiveMode } from "../../shared/navigation/types";
import { googlePhoneError, localMobile } from "../../services/googlePhone";
import { identityKey } from "../fixtures/google";
import { demoAccess, demoOtp } from "../fixtures/credentials";
import { ensure, get } from "../store/common";
import { nextId, type Context, type MockStore } from "../store/createMockStore";
import { local } from "../utils/mockClock";

export function googleHandler(store: MockStore,
  issue: (ctx: Context, purpose: OtpChallenge["purpose"]) => OtpChallenge,
  hasPhone: (ctx: Context, value: string) => boolean): AuthService["google"] {
  const g = store.google;
  return input => {
    const pending = g.active;
    let commit = () => {};
    return store.run<GoogleResult>("auth.google", c => {
      ensure(!c.userId && pending && g.active === pending && pending.flowId === input.flowId,
        "INVALID_STATE", "Phiên Google không còn hiệu lực. Hãy chọn lại tài khoản.");
      const { identity: source, step } = pending;
      const { provider, subject, fullName, email, avatarUrl } = source;
      const identity = { provider, subject, fullName, email, avatarUrl };
      const key = identityKey(identity);
      const linked = g.links.get(key);
      const existing = c.db.accounts.find(a => a.email.toLowerCase() === email.toLowerCase());
      const signIn = (userId: string, mode: ActiveMode): GoogleResult => {
        commit = () => {
          g.links.set(key,userId);
          if (input.action === "complete") g.only.add(userId);
          store.setSession(userId,mode);
        };
        return { stage: "signedIn", session: { userId, accessToken: demoAccess }, mode };
      };
      const advance = (next: NonNullable<typeof step>, phone?: string, accountId?: string) => {
        // Replace the object to invalidate concurrent operations on the previous step.
        commit = () => { g.advance({ ...pending, step: next, phone, accountId }); };
        return next;
      };
      const unique = (phone: string) => {
        ensure(!hasPhone(c,phone),"VALIDATION_ERROR",
          "Số điện thoại đã được sử dụng. Hãy đăng nhập hoặc khôi phục tài khoản.");
      };
      const send = (phone: string) => {
        unique(phone);
        return advance({ stage: "otp", challenge: issue(c,"google_registration"),
          maskedPhone: phone.slice(0,3) + " ••• " + phone.slice(-3) },phone);
      };
      if (input.action === "exchange") {
        ensure(!step,"INVALID_STATE");
        ensure(source.id !== "G07","UNAUTHORIZED","Không thể xác thực Google. Hãy thử tài khoản khác.");
        ensure(!source.locked,"FORBIDDEN","Tài khoản đang bị khóa.");
        if (linked) {
          get(c.db.accounts,linked);
          return signIn(linked,g.modes.get(linked) ?? source.mode ?? "learner");
        }
        return advance({ stage: existing ? "link" : "phone", identity },undefined,existing?.id);
      }
      ensure(!linked && step,"INVALID_STATE");
      if (input.action === "link") {
        ensure(step.stage === "link" && existing && existing.id === pending.accountId &&
          input.confirm === true && !g.access(existing.id),"FORBIDDEN");
        ensure(store.passwords.verifiesLink(existing.id,input.password),"UNAUTHORIZED","Mật khẩu NearEdu không đúng.");
        return signIn(existing.id,g.modes.get(existing.id) ?? "learner");
      }
      ensure(!existing,"INVALID_STATE","Email đã được đăng ký. Hãy chọn lại tài khoản.");
      if (input.action === "phone") {
        ensure(step.stage === "phone","INVALID_STATE");
        const error = googlePhoneError(input.phone);
        ensure(!error,"VALIDATION_ERROR",error);
        return send(localMobile(input.phone));
      }
      if (input.action === "change") {
        ensure(step.stage === "otp" || step.stage === "role","INVALID_STATE");
        return advance({ stage: "phone", identity });
      }
      const phone = pending.phone;
      ensure(phone,"INVALID_STATE");
      if (input.action === "complete") {
        ensure(step.stage === "role" && ["learner","tutor"].includes(input.initialMode),"INVALID_STATE");
        unique(phone);
        const userId = nextId(c.db,"user");
        c.db.accounts.push({ id: userId, version: "1", fullName, email, phone, avatarUrl });
        c.db.scores.learners.push({ userId, mode: "learner", score: 5, status: "active", canBook: true,
          month: local(c.now).date.slice(0,7) });
        c.db.settings.push({ userId, version: "1", reminders: { remindersEnabled: false } });
        return signIn(userId,input.initialMode);
      }
      ensure(step.stage === "otp" && step.challenge.purpose === "google_registration" &&
        step.challenge.id === input.challengeId,"INVALID_STATE");
      if (input.action === "resend") {
        ensure(!step.challenge.resendAt || c.now >= step.challenge.resendAt,"TOO_EARLY");
        return send(phone);
      }
      ensure(input.action === "verify" && step.challenge.expiresAt && step.challenge.expiresAt > c.now,
        "INVALID_STATE","Mã đã hết hạn. Vui lòng gửi lại mã.");
      ensure(input.otp === demoOtp,"VALIDATION_ERROR","Mã OTP không đúng.");
      return advance({ stage: "role" },phone);
    },input,() => commit());
  };
}
