import { googleHandler } from "./google";
import { localMobile } from "../../services/googlePhone";
import { attendanceReminders } from "./notifications";
import { rateAllowed, subjectsAllowed } from "../../services/tutorRules";
import { saveArea, savePhoto, saveWeek, submitDocuments } from "../store/tutorSetup";
import type { Services } from "../../services/createServices";
import type { OtpChallenge, TutorProfile, UpdateAccountInput } from "../../types/domain";
import { demoAccess, demoOtp, demoResetProof, invalidDemoPassword, demoPhone } from "../fixtures/credentials";
import { local, shift } from "../utils/mockClock";
import { MockError, ensure, found, get, page, revision } from "../store/common";
import { nextId, type Context, type MockStore } from "../store/createMockStore";
import { learnerScore, myTutor, ownTutor, profile, requireMode, tutorScore } from "../store/mockSelectors";

function issue(ctx: Context, purpose: OtpChallenge["purpose"]) {
  return { purpose, id: nextId(ctx.db,"otp"), expiresAt: shift(ctx.now,5), resendAt: shift(ctx.now,1) };
}

function challenge(ctx: Context, key: string) {
  const row = found(ctx.db.challenges.find(c => c.challenge.id === key));
  ensure(row.owner === ctx.userId,"FORBIDDEN");
  ensure(!row.used, "INVALID_STATE");
  return row;
}

function updateIdentity(c: Context, input: UpdateAccountInput) {
  ensure(!("email" in input || "phone" in input));
  ensure(input.expectedUserId === undefined || input.expectedUserId === c.userId, "FORBIDDEN");
  const a = get(c.db.accounts, c.userId);
  if (input.fullName !== undefined) ensure(input.fullName.trim());
  const uri = input.avatarUrl;
  if (uri != null) {
    ensure(/^(?:(?:file|content|https):\/\/|mock:\/\/ava(?:tar)?\/)\S+$/.test(uri));
    ensure(!c.db.verifications.some(row => row.documents.some(d => d.localUri === uri || d.authorizedUri === uri)));
    ensure(!c.db.appeals.some(row => row.evidence.some(e => e.localUri === uri || e.authorizedUri === uri)));
  }
  const next = { ...a, version: revision(input, a), fullName: input.fullName?.trim() ?? a.fullName,
    avatarUrl: uri === undefined ? a.avatarUrl : uri ?? undefined };
  c.db.accounts[c.db.accounts.indexOf(a)] = next;
  return next;
}

export function accountHandlers(store: MockStore): Pick<Services, "auth" | "profile" | "verification" | "settings" | "subject"> {
  const { run, passwords } = store;
  const hasPhone = (c: Context, phone: string) =>
    localMobile(phone) === demoPhone || c.db.accounts.some(a => localMobile(a.phone) === localMobile(phone));
  return {
    auth: {
      google: googleHandler(store, issue, hasPhone),
      login: input => run("auth.login", ({db}) => {
        const account = db.accounts.find(a => a.email.toLowerCase() === input.email.trim().toLowerCase());
        ensure(account,"NOT_FOUND");
        ensure(input.password.trim() && input.password !== invalidDemoPassword, "UNAUTHORIZED");
        ensure(passwords.acceptsLogin(account.id, input.password), "UNAUTHORIZED");
        store.setSession(account.id);
        passwords.rememberLogin(input.password);
        return { userId: account.id, accessToken: demoAccess };
      }),
      logout: () => run("auth.logout", () => store.setSession(null)),
      getCurrentAccount: () => run("auth.getCurrentAccount", c => get(c.db.accounts,c.userId)),
      register: input => run("auth.register", c => {
        const email = input.email.trim().toLowerCase();
        const fullName = input.fullName.trim();
        const phone = input.phone.trim();
        ensure(fullName && /^\S+@\S+\.\S+$/.test(email) && phone && input.password.trim() && input.password !== invalidDemoPassword);
        ensure(!c.db.accounts.some(a => a.email === email), "VALIDATION_ERROR", "Email đã được sử dụng.");
        ensure(!hasPhone(c,phone), "VALIDATION_ERROR", "Số điện thoại đã được sử dụng.");
        const otp = issue(c,"registration");
        c.db.challenges.push({ owner: c.userId, challenge: otp, initialMode: input.initialMode ?? "learner", registration: { email, fullName, phone } });
        return otp;
      },input, otp => passwords.pending(otp.id, input.password)),
      forgotPassword: input => run("auth.forgotPassword", c => {
        ensure(input.phone.trim());
        ensure(hasPhone(c,input.phone.trim()),"NOT_FOUND");
        const otp = issue(c,"password_reset");
        const recoveryUserId = (localMobile(input.phone) === demoPhone ? c.db.accounts[0] :
          c.db.accounts.find(a => localMobile(a.phone) === localMobile(input.phone)))?.id;
        ensure(recoveryUserId && !store.google.only.has(recoveryUserId), "FORBIDDEN", "Hãy đăng nhập bằng Google.");
        c.db.challenges.push({ owner: c.userId, challenge: otp, recoveryUserId });
        return otp;
      },input),
      resendOtp: input => run("auth.resendOtp", c => {
        const row = challenge(c,input.challengeId);
        ensure(!row.verified, "INVALID_STATE");
        ensure(!row.challenge.resendAt || c.now >= row.challenge.resendAt,"TOO_EARLY");
        row.challenge = issue(c,row.challenge.purpose);
        return row.challenge;
      },input, otp => passwords.resend(input.challengeId, otp.id)),
      verifyOtp: input => run("auth.verifyOtp", c => {
        const row = challenge(c,input.challengeId);
        ensure(!row.verified && (!row.challenge.expiresAt || row.challenge.expiresAt > c.now),"INVALID_STATE");
        ensure(input.otp === demoOtp, "VALIDATION_ERROR", "Mã OTP không đúng.");
        row.verified = true;
        const registration = row.registration;
        if (!registration) return { purpose: "password_reset" as const, challengeId: input.challengeId, resetProof: demoResetProof + "-" + row.challenge.id };
        ensure(!c.db.accounts.some(a => a.email === registration.email || localMobile(a.phone) === localMobile(registration.phone)),"INVALID_STATE");
        const userId = nextId(c.db,"user");
        c.db.accounts.push({ ...registration, id: userId, version: "1" });
        c.db.scores.learners.push({ userId, mode: "learner", score: 5, status: "active", canBook: true,
          month: local(c.now).date.slice(0,7) });
        c.db.settings.push({ userId, version: "1", reminders: { remindersEnabled: false } });
        row.used = true;
        return { purpose: "registration" as const, initialMode: row.initialMode ?? "learner",
          session: { userId, accessToken: demoAccess } };
      },input, data => {
        if (data.purpose === "registration") {
          passwords.activate(input.challengeId, data.session.userId);
          store.setSession(data.session.userId, data.initialMode);
        }
      }),
      resetPassword: input => run("auth.resetPassword", c => {
        const row = challenge(c,input.challengeId);
        ensure(row.challenge.purpose === "password_reset" && row.verified && input.resetProof === demoResetProof + "-" + row.challenge.id,"FORBIDDEN");
        ensure(!row.challenge.expiresAt || row.challenge.expiresAt > c.now,"INVALID_STATE");
        ensure(input.newPassword.trim() && input.newPassword !== invalidDemoPassword);
        ensure(row.recoveryUserId, "NOT_FOUND");
        row.used = true;
        passwords.replace(row.recoveryUserId, input.newPassword);
      },input),
    },
    profile: {
      getMyProfile: () => run("profile.getMyProfile", c => ({
        googleAccess: store.google.access(c.userId), account: get(c.db.accounts,c.userId), learnerReputation: learnerScore(c.db,c.userId),
      })),
      updateAccount: input => run("profile.updateAccount", c => {
        ensure(input.fullName !== undefined || input.avatarUrl !== undefined);
        return updateIdentity(c, input);
      },input),
      getTutorProfile: expectedMode => run("profile.getTutorProfile", c => {
        if (expectedMode !== undefined) requireMode(c, "tutor");
        const t = myTutor(c);
        return t ? profile(c.db,t) : null;
      }),
      saveTutorProfile: input => run("profile.saveTutorProfile", c => {
        if ("tutorId" in input) {
          const tutor = ownTutor(c);
          ensure(tutor.id === input.tutorId, "FORBIDDEN");
          ensure(tutor.activatedAt && input.expectedVersion === tutor.version, "INVALID_STATE");
          ensure(typeof input.accepting === "boolean");
          ensure(!input.accepting || tutorScore(c.db, c.userId).canAccept, "REPUTATION_BLOCKED");
          const updated = { ...tutor, version: revision(input, tutor), accepting: input.accepting };
          c.db.tutors[c.db.tutors.indexOf(tutor)] = updated;
          return profile(c.db, updated);
        }
        const { hourlyRateVnd, subjectIds, accepting } = input;
        const school = input.school.trim(), major = input.major.trim(), bio = input.bio.trim();
        ensure(school && major && bio && typeof accepting === "boolean" && rateAllowed(hourlyRateVnd));
        ensure(subjectsAllowed(subjectIds, c.db.subjects));
        const old = myTutor(c);
        const setup = "expectedTutorId" in input ? input : undefined;
        if (setup) {
          requireMode(c, "tutor");
          ensure(setup.expectedUserId === c.userId, "FORBIDDEN");
          get(c.db.accounts, c.userId);
          ensure((old?.id ?? null) === setup.expectedTutorId && old?.version === setup.expectedVersion, "INVALID_STATE");
          if (old) {
            const w = c.db.weekly.find(row => row.tutorId === old.id);
            ensure(w && w.version === setup.weeklyVersion, "INVALID_STATE");
            ensure(!old.activatedAt || old.accepting === accepting, "INVALID_STATE");
          }
        }
        const areaId = "expectedTutorId" in input ? saveArea(c, input, old?.areaId) : input.areaId;
        ensure(c.db.locations.some(l => l.areaId === areaId));
        const t: TutorProfile = { school, major, bio, hourlyRateVnd, subjectIds, areaId, accepting,
          id: old?.id ?? nextId(c.db,"tutor"), userId: c.userId, activatedAt: old?.activatedAt ?? c.now,
          version: revision(input,old) };
        if (old) {
          // Editing preserves the preference. Reputation independently gates discovery and booking.
          const preservingPreference = setup && old.activatedAt && old.accepting === accepting;
          ensure(!accepting || preservingPreference || tutorScore(c.db,c.userId).canAccept,"REPUTATION_BLOCKED");
          c.db.tutors[c.db.tutors.indexOf(old)] = t;
        } else {
          c.db.tutors.push(t);
          c.db.scores.tutors.push({ userId: c.userId, mode: "tutor", score: 5, status: "active",
            canAccept: true, month: local(c.now).date.slice(0,7) });
          c.db.weekly.push({ tutorId: t.id, version: "1", slots: [] });
        }
        if (setup) {
          const errors = store.config.errors;
          if (errors["availability.saveWeekly"]) throw new MockError(errors["availability.saveWeekly"]);
          saveWeek(c, { slots: setup.slots, expectedVersion: setup.weeklyVersion, requestId: setup.requestId });
          if (setup.photo) {
            if (errors["verification.submitVerification"]) throw new MockError(errors["verification.submitVerification"]);
            savePhoto(c, setup.photo, setup.requestId);
          }
        }
        return profile(c.db,t);
      },input),
      changePassword: input => run("profile.changePassword", c => {
        ensure(input.currentPassword.trim() && input.newPassword.trim() && input.currentPassword !== input.newPassword);
        if (input.newPassword === invalidDemoPassword) {
          throw new MockError("VALIDATION_ERROR", "Mật khẩu mới không hợp lệ.", "newPassword");
        }
        if (!passwords.matchesCurrent(c.userId, input.currentPassword)) {
          throw new MockError("VALIDATION_ERROR", "Mật khẩu hiện tại không đúng.", "currentPassword");
        }
        // One revision for Stitch 24's single Save action, even with identity changes.
        updateIdentity(c, input);
      },input, () => passwords.replace(found(store.currentUserId ?? undefined), input.newPassword)),
    },
    verification: {
      getLatest: () => run("verification.getLatest", c => {
        const tutor = ownTutor(c);
        return c.db.verifications.findLast(v => v.tutorId === tutor.id) ?? null;
      }),
      submitVerification: input => run("verification.submitVerification", c =>
        submitDocuments(c, input, input.assetIds.map(id => ({ id }))), input),
    },
    settings: {
      getReminderPlan: () => run("settings.getReminderPlan", c => ({
        complete: true,
        settings: found(c.db.settings.find(s => s.userId === c.userId)),
        reminders: attendanceReminders(c),
      })),
      getSettings: () => run("settings.getSettings", c => found(c.db.settings.find(s => s.userId === c.userId))),
      updateReminders: input => run("settings.updateReminders", c => {
        const current = found(c.db.settings.find(s => s.userId === c.userId));
        ensure(typeof input.remindersEnabled === "boolean");
        const updated = { ...current, reminders: { remindersEnabled: input.remindersEnabled }, version: revision(input,current) };
        c.db.settings[c.db.settings.indexOf(current)] = updated;
        return updated;
      },input),
    },
    subject: { listSubjects: params => run("subject.listSubjects", c => page(c.db.subjects,params)) },
  };
}
