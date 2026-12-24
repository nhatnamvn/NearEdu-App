import type { Services } from "../../services/createServices";
import type { Account, ReputationSummary } from "../../types/domain";
import type { ActiveMode } from "../../shared/navigation/types";
import type { ServiceResponse } from "../../types/common";
import { confirmation, requestId, required } from "../auth/utils/validation";

export const emptyPasswords = { currentPassword: "", newPassword: "", confirm: "" };
export type AccountDraft = typeof emptyPasswords & { fullName: string; avatarUrl?: string };

export function draftFor(account: Account): AccountDraft {
  return { fullName: account.fullName, avatarUrl: account.avatarUrl, ...emptyPasswords };
}

export function changingPassword(draft: AccountDraft) {
  return !!(draft.currentPassword || draft.newPassword || draft.confirm);
}

export function dirty(account: Account, draft: AccountDraft) {
  return draft.fullName.trim() !== account.fullName || draft.avatarUrl !== account.avatarUrl || changingPassword(draft);
}

export function fieldErrors(draft: AccountDraft) {
  const { currentPassword, newPassword, confirm } = draft;
  return {
    fullName: required(draft.fullName),
    ...(changingPassword(draft) && {
      currentPassword: required(currentPassword),
      newPassword: required(newPassword) ?? (currentPassword === newPassword ? "Mật khẩu mới phải khác mật khẩu hiện tại." : undefined),
      confirm: confirmation(newPassword, confirm),
    }),
  };
}

export async function saveDraft(service: Services["profile"], account: Account, draft: AccountDraft): ServiceResponse<void> {
  const input = {
    requestId: requestId(), expectedVersion: account.version, expectedUserId: account.id,
    ...(draft.fullName.trim() !== account.fullName && { fullName: draft.fullName.trim() }),
    ...(draft.avatarUrl !== account.avatarUrl && { avatarUrl: draft.avatarUrl ?? null }),
  };
  if (changingPassword(draft)) {
    return service.changePassword({ ...input, currentPassword: draft.currentPassword, newPassword: draft.newPassword });
  }
  const result = await service.updateAccount(input);
  return result.ok ? { ok: true, data: undefined } : result;
}

export const scoreLabel = (score: number) => String(score).replace(".", ",") + "/5";
export function restricted(score: ReputationSummary) {
  return score.status === "restricted" || score.score <= 0 ||
    (score.mode === "learner" ? score.canBook === false : score.canAccept === false);
}

export type ModeDecision = {
  mode: ActiveMode;
  tutorActive?: boolean;
  setup?: "missing" | "draft";
  restricted?: boolean;
};

export async function checkMode(api: Services, target: ActiveMode, expectedUserId?: string): ServiceResponse<ModeDecision> {
  const me = await api.auth.getCurrentAccount();
  if (!me.ok) return me;
  const denied = { ok: false, error: { code: "FORBIDDEN", message: "Không thể xác nhận tài khoản.", retryable: false } } as const;
  if (expectedUserId && me.data.id !== expectedUserId) return denied;
  if (target === "learner") return { ok: true, data: { mode: target } };
  const result = await api.profile.getTutorProfile();
  if (!result.ok) return result;
  const tutor = result.data;
  if (tutor && tutor.userId !== me.data.id) return denied;
  if (!tutor?.activatedAt) {
    return { ok: true, data: { mode: target, tutorActive: false, setup: tutor ? "draft" : "missing" } };
  }
  let score = tutor.tutorReputation;
  if (!score) {
    const fallback = await api.reputation.getMyReputation("tutor");
    if (!fallback.ok) return fallback;
    score = fallback.data;
  }
  if (score.userId !== me.data.id || score.mode !== target) return denied;
  return { ok: true, data: { mode: target, tutorActive: true, restricted: restricted(score) } };
}
