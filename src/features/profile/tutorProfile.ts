import type { Services } from "@/services/createServices";
import type { OwnTutorProfile } from "@/services/contracts/profile.contract";
import type { ServiceResponse } from "@/types/common";
import type { Account, TutorVerification } from "@/types/domain";

export type TutorProfileData = {
  account: Account;
  tutor: OwnTutorProfile | null;
  verification?: Pick<TutorVerification, "status" | "rejectionReason">;

};

export async function loadTutorProfile(api: Services): ServiceResponse<TutorProfileData> {
  const [me, result] = await Promise.all([
    api.auth.getCurrentAccount(), api.profile.getTutorProfile("tutor"),
  ]);
  if (!me.ok) return me;
  if (!result.ok) return result;
  const denied = { ok: false, error: { code: "FORBIDDEN", message: "Không thể xác nhận hồ sơ.", retryable: false } } as const;
  const account = me.data;
  const tutor = result.data;
  const score = tutor?.tutorReputation;
  if (tutor && (tutor.userId !== account.id || !score || score.userId !== account.id || score.mode !== "tutor")) return denied;
  const data: TutorProfileData = { account, tutor };
  if (tutor) {
    const latest = await api.verification.getLatest();
    if (!latest.ok) return latest;
    if (latest.data) {
      const { tutorId, status, rejectionReason } = latest.data;
      if (tutorId !== tutor.id) return denied;
      data.verification = { status, rejectionReason: status === "rejected" ? rejectionReason : undefined };
    }
  }
  return { ok: true, data };
}
