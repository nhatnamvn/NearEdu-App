import type { EntityId, ISODateTime } from "../common";
import type { ActiveMode } from "@/shared/navigation/types";

export type ReputationStatus = "active" | "restricted";

/** Private monthly score, supplied by the server independently for each mode. */
export type ReputationSummary<M extends ActiveMode = ActiveMode> = {
  userId: EntityId;
  /** YYYY-MM in Asia/Ho_Chi_Minh. */
  month: string;
  score: number;
  status: ReputationStatus;
} & (M extends "learner"
  ? { mode: M; canBook?: boolean }
  : { mode: M; canAccept?: boolean });

export interface ReputationEvent {
  readonly id: EntityId;
  subjectUserId: EntityId;
  mode: ActiveMode;
  sourceType: string;
  sourceId: EntityId;
  delta: number;
  effectiveAt: ISODateTime;
  sessionId?: EntityId;
  status?: "applied";
  month?: ReputationSummary["month"];
}
