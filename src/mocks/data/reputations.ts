import type { Account, CancellationRequest, LearningSession, ReputationEvent, ReputationSummary } from "@/types/domain";
import { id } from "../utils/mockIds";
import { local } from "../utils/mockClock";

// Independent server snapshots include activity outside the 40-session sample.
// The three example events are not a complete ledger. Never recalculate balances from them.
export function makeScores(accounts: Account[], month: string) {
  const learners = accounts.map(({ id: userId }, i): ReputationSummary<"learner"> => ({
    userId, mode: "learner", month, score: i === 22 ? 0 : [4,5,4.5,3,5][i % 5],
    status: i === 22 ? "restricted" : "active", canBook: i !== 22,
  }));
  const tutors = accounts.slice(0, 24).map(({ id: userId }, i): ReputationSummary<"tutor"> => ({
    userId, mode: "tutor", month, score: i === 23 ? 0 : [4.5,5,4,5,3][i % 5],
    status: i === 23 ? "restricted" : "active", canAccept: i !== 23,
  }));
  return { learners, tutors };
}

export function makeEvents(cancellations: CancellationRequest[], sessions: LearningSession[], absenceDecision?: string): ReputationEvent[] {
  const examples: [number, ReputationEvent["mode"], string, string, number, string | undefined][] = [
    [1, "tutor", "cancellation", cancellations[1].id, -0.5, cancellations[1].respondedAt],
    [1, "learner", "cancellation", cancellations[2].id, -1, cancellations[2].respondedAt],
    [34, "learner", "absence", sessions[39].id, -1, absenceDecision],
  ];
  return examples.map(([user, mode, sourceType, sourceId, delta, at], i) => {
    if (!at) throw new Error("Missing decision timestamp");
    return { id: id("event", i + 1), subjectUserId: id("user", user), mode, sourceType, sourceId, delta,
      effectiveAt: at, month: local(at).date.slice(0, 7) };
  });
}
