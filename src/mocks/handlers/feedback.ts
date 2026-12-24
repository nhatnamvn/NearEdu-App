import type { Services } from "../../services/createServices";
import type { ActiveMode } from "../../shared/navigation/types";
import { isEvidenceList, isLocalPhoto } from "../../services/evidence";
import { day, shift } from "../utils/mockClock";
import type { CreateAppealInput, Appeal, ReputationSummary, Review } from "../../types/domain";
import { ratingFor } from "../data/reviews";
import { MockError, ensure, get, page, revision } from "../store/common";
import { nextId, type Context, type MockStore } from "../store/createMockStore";
import { reviewView, eligibility, learnerScore, lesson, publicReviews, requireMode, sessionView, tutorScore } from "../store/mockSelectors";
import { notify } from "./notifications";
import { checkTutor } from "../store/teachingRequests";

function evidence(c: Context, input: CreateAppealInput): Appeal["evidence"] {
  if (input.images !== undefined) {
    ensure(!input.evidenceIds && Array.isArray(input.images) && isEvidenceList(input.images) &&
      input.images.every(isLocalPhoto) && new Set(input.images.map(i => i.localUri)).size === input.images.length);
    ensure(input.images.every(image => !c.db.verifications.some(v => v.documents.some(d =>
      d.localUri === image.localUri || d.authorizedUri === image.localUri))));
    ensure(input.images.every(image => !c.db.appeals.some(a => a.reporterId !== c.userId &&
      a.evidence.some(e => e.localUri === image.localUri))), "FORBIDDEN");
    const photos = input.images.map(({ localUri }) => ({
      id: nextId(c.db,"evidence"), kind: "image" as const, localUri,
    }));
    ensure(isEvidenceList(photos));
    return photos;
  }
  // Already-issued asset references used by existing service consumers. No synthetic upload URL.
  const ids = input.evidenceIds;
  ensure(Array.isArray(ids) && isEvidenceList(ids) && new Set(ids).size === ids.length &&
    ids.every(id => typeof id === "string" && /^[a-zA-Z0-9_-]+$/.test(id)));
  ensure(ids.every(id => !c.db.verifications.some(v => v.documents.some(d => d.id === id))));
  ensure(ids.every(id => !c.db.appeals.some(a => a.reporterId !== c.userId &&
    a.evidence.some(e => e.id === id && (e.localUri || e.authorizedUri)))), "FORBIDDEN");
  const assets = ids.map(id => ({ id, kind: "image" as const }));
  ensure(isEvidenceList(assets));
  return assets;
}

function score<M extends ActiveMode>(c: Context, mode: M): ReputationSummary<M> {
  requireMode(c,mode);
  const byMode: { [K in ActiveMode]: () => ReputationSummary<K> } = {
    learner: () => learnerScore(c.db,c.userId),
    tutor: () => tutorScore(c.db,c.userId),
  };
  return byMode[mode]();
}

export function feedbackHandlers({run}: MockStore): Pick<Services,"reputation" | "review" | "appeal"> {
  return {
    reputation: { getMyReputation: mode => run("reputation.getMyReputation", c => score(c,mode)) },
    review: {
      getReviewEligibility: key => run("review.getReviewEligibility", c => {
        requireMode(c,"learner");
        return eligibility(c.db,lesson(c,key).s);
      }),
      getReview: key => run("review.getReview", c => reviewView(c,get(c.db.reviews,key))),
      listTutorReviews: (key,p) => run("review.listTutorReviews", c => {
        get(c.db.tutors,key);
        const rows = publicReviews(c.db).filter(r => r.tutorId === key)
          .sort((a,b) => b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id))
          .map(r => {
            const learner = get(c.db.accounts, r.learnerId);
            return { ...reviewView(c, r), learnerName: learner.fullName, learnerAvatarUrl: learner.avatarUrl };
          });
        return page(rows, p);
      }),
      createReview: input => run("review.createReview", c => {
        requireMode(c,"learner");
        const { s, b, other } = lesson(c,input.sessionId);
        ensure(get(c.db.tutors,b.tutorId).userId !== c.userId,"FORBIDDEN");
        const allowed = eligibility(c.db,s);
        ensure(!allowed.isReviewed,"ALREADY_REVIEWED");
        ensure(allowed.canReview,"INVALID_STATE");
        revision(input,s);
        ensure(Number.isInteger(input.stars) && input.stars >= 1 && input.stars <= 5);
        ensure(input.comment === undefined || typeof input.comment === "string");
        const review: Review = { id: nextId(c.db,"review"), version: "1", learnerId: c.userId, tutorId: b.tutorId,
          sessionId: s.id, stars: input.stars, comment: input.comment?.trim() || undefined, createdAt: c.now };
        c.db.reviews.unshift(review);
        notify(c,other.userId,"tutor","Bạn vừa nhận đánh giá mới",
          { kind: "review", target: { sessionId: s.id, reviewId: review.id } });
        return { review: reviewView(c,review), summary: ratingFor(b.tutorId,publicReviews(c.db)) };
      },input),
    },
    appeal: {
      getAppealDetail: key => run("appeal.getAppealDetail", c => {
        const appeal = get(c.db.appeals,key);
        checkTutor(c, appeal.sessionId);
        ensure(appeal.reporterId === c.userId && (!appeal.reporterMode || appeal.reporterMode === c.mode),"FORBIDDEN");
        return { appeal, session: lesson(c,appeal.sessionId).s };
      }),
      createAppeal: input => run("appeal.createAppeal", c => {
        if (input.expectedMode !== undefined) requireMode(c, input.expectedMode);
        checkTutor(c, input.sessionId);
        ensure(input.expectedReporterId === undefined || input.expectedReporterId === c.userId,"FORBIDDEN");
        const { s, self, other } = lesson(c,input.sessionId);
        const view = sessionView(c,s.id);
        if ((input.reason === "tutor_absent" || input.reason === "learner_absent") && other.checkedInAt) {
          throw new MockError("INVALID_STATE","Đối phương đã check-in. Không thể báo vắng.");
        }
        const version = revision(input,s);
        const { reason, description } = input;
        ensure(reason === "incorrect_review" || input.reviewId === undefined);
        ensure(typeof description === "string" && description.trim() && ["learner_absent","tutor_absent","missed_check_in","missed_check_out",
          "incorrect_review","gps_error"].includes(reason));
        ensure(s.state !== "cancelled" && !s.absentMode,"INVALID_STATE");
        ensure(!c.db.appeals.some(a => a.reporterId === c.userId && a.sessionId === s.id && a.reason === reason),"INVALID_STATE");
        const base = { id: nextId(c.db,"appeal"), version: "1", sessionId: s.id, reporterId: c.userId,
          reporterMode: c.mode, status: "pending" as const, description: description.trim(), submittedAt: c.now,
          decisionDueAt: shift(c.now,day), evidence: evidence(c,input) };
        let session = s;
        if (reason === "learner_absent" || reason === "tutor_absent") {
          const absentMode = reason === "learner_absent" ? "learner" : "tutor";
          ensure(c.mode !== absentMode,"FORBIDDEN");
          ensure(base.evidence.length);
          ensure(self.status === "checked_in" && !other.checkedInAt,"INVALID_STATE");
          ensure(view.canReportAbsence,"TOO_EARLY");
          session = { ...s, version, state: "ended_for_absence", absentMode, closedAt: c.now };
          c.db.sessions[c.db.sessions.indexOf(s)] = session;
          notify(c,other.userId,absentMode,"Đối phương đã báo vắng mặt",{kind:"session",target:{sessionId:s.id}});
        } else if (reason === "incorrect_review") {
          requireMode(c,"tutor");
          const review = get(c.db.reviews, input.reviewId);
          ensure(review.sessionId === s.id);
          ensure(input.expectedReviewVersion === undefined || input.expectedReviewVersion === review.version, "INVALID_STATE");
          ensure(view.review?.id === review.id && view.review.canAppeal, "INVALID_STATE");
        } else {
          ensure(view.checkInOpensAt && c.now >= view.checkInOpensAt,"TOO_EARLY");
          if (reason === "missed_check_in") ensure(!self.checkedInAt,"INVALID_STATE");
          if (reason === "missed_check_out") {
            ensure(self.checkedInAt && !self.checkedOutAt,"INVALID_STATE");
            ensure(view.checkOutOpensAt && c.now >= view.checkOutOpensAt,"TOO_EARLY");
          }
          if (view.submitDeadlineAt && c.now >= view.submitDeadlineAt) {
            throw new MockError("INVALID_STATE","Đã hết thời hạn gửi kháng cáo.");
          }
          ensure(view.appealReasons?.includes(reason),"INVALID_STATE");
        }
        const appeal: Appeal = reason === "incorrect_review" ?
          { ...base, reason, reviewId: input.reviewId } :
          reason === "tutor_absent" || reason === "learner_absent" ?
            { ...base, reason, reportedUserId: other.userId } :
            { ...base, reason, submitDeadlineAt: view.submitDeadlineAt };
        c.db.appeals.unshift(appeal);
        return { appeal, session };
      },input),
    },
  };
}
