import type { ActiveMode } from "../../shared/navigation/types";
import type { MutationInput, ServiceErrorCode, ServiceResponse } from "../../types/common";
import type { Account, OtpChallenge, TutorProfile } from "../../types/domain";
import type { Services } from "../../services/createServices";
import { createMockDataset, type MockDataset } from "../createMockDataset";
import { local, mockClock } from "../utils/mockClock";
import { googleFixtures, linkFixturePassword } from "../fixtures/google";
import { policy } from "./policy";
import { MockError, ensure } from "./common";

type Operation = { [S in keyof Services]-?: `${S}.${keyof Services[S] & string}` }[keyof Services];
type Challenge = {
  owner: string;
  challenge: OtpChallenge;
  initialMode?: ActiveMode;
  registration?: Pick<Account, "email" | "fullName" | "phone">;
  recoveryUserId?: string;
  verified?: boolean;
  used?: boolean;
};

export interface MockOptions {
  /** Optional presentation context. Membership checks still use the authenticated account. */
  onMutation?: (operation:string) => void;
  getActiveMode?: () => ActiveMode;
  referenceTime?: Date | string;
  seed?: number;
  /** Explicit opt-in for tests of already authenticated flows. */
  startAsDemo?: boolean;
  delay?: number;
  offline?: boolean;
  networkError?: boolean;
  errors?: Partial<Record<Operation, ServiceErrorCode>>;
}

// The store holds JSON DTOs only. Do not depend on platform-specific structuredClone.
function copy<T>(data: T): T {
  return data === undefined ? data : JSON.parse(JSON.stringify(data));
}

function initialState(d: MockDataset) {
  const { accounts, verifications, categories, subjects, locations, weekly, bookings, sessions,
    attendance, cancellations, scores, reviews, appeals, messages, notifications, settings } = d;
  // Discard seed projections. A conversation stores only its identity and directional membership.
  const tutors: TutorProfile[] = d.tutorProfiles.map(({ratingAverage, ratingCount, tutorReputation, ...t}) => t);
  const threads = d.threads.map(({conversation: c}) => ({
    id: c.id, version: c.version, learnerId: c.participants[0].userId, teacherId: c.participants[1].userId,
  }));
  const challenges: Challenge[] = [];
  const events: MockDataset["notifications"] = notifications.map(n => n.kind === "cancellation" ? { ...n, actions: undefined } : n);
  return { accounts, tutors, verifications, categories, subjects, locations, weekly, bookings, sessions,
    attendance, cancellations, scores, reputationEvents: d.reputationEvents, reviews, appeals, threads, messages, notifications: events, settings, challenges,
    recommendations: d.scenarios.discovery.recommendations, dorm: d.scenarios.discovery.dorm,
    center: d.currentLocation.point, serial: 0 };
}

export type MockState = ReturnType<typeof initialState>;
export type Context = { db: MockState; userId: string; mode: ActiveMode; now: string };
export const nextId = (db: MockState, kind: string) => kind + "-mock-" + ++db.serial;

export function createMockStore(options: MockOptions = {}) {
  const dataset = createMockDataset(options.referenceTime, options.seed);
  const demo = dataset.demoAccount.id;
  const seed = initialState(dataset);
  const google = googleFixtures(seed.accounts);
  const config = { delay: options.delay ?? 400, offline: !!options.offline, networkError: !!options.networkError,
    errors: { ...options.errors } };
  type Retry = { fingerprint: string; result: string; mode: ActiveMode };
  const retries = new Map<string, Retry>();
  const privateRetries = new Map<string, Retry>();
  // Dev only. Keep test credentials out of DTOs, snapshots, retry payloads and persistence.
  const credentials = new Map<string, string>();
  const registrations = new Map<string, string>();
  let loginPassword: string | undefined;
  let db = copy(seed);
  const initialUser = options.startAsDemo ? demo : null;
  let currentUserId: string | null = initialUser;
  let activeMode: ActiveMode = "learner";
  let fixed = options.referenceTime === undefined ? undefined : dataset.referenceTime;
  let generation = 0;
  const now = () => fixed ?? new Date().toISOString();
  const mode = () => options.getActiveMode?.() ?? activeMode;

  // Simulate a new monthly snapshot, keeping prior scores for controlled clock tests.
  // Bookings, attendance, review stars and the tutor's own accepting setting are independent.
  const months = new Map<string, MockState["scores"]>();
  function syncMonth(instant: string) {
    const month = local(instant).date.slice(0,7);
    const previous = db.scores.learners[0].month;
    if (month === previous) return;
    months.set(previous,db.scores);
    const saved = months.get(month);
    const defaults = { month, score: policy.newMonthScore, status: "active" as const };
    db.scores = {
      learners: db.scores.learners.map(r => saved?.learners.find(s => s.userId === r.userId) ??
        { ...r, ...defaults, canBook: true }),
      tutors: db.scores.tutors.map(r => saved?.tutors.find(s => s.userId === r.userId) ??
        { ...r, ...defaults, canAccept: true }),
    };
    months.delete(month);
  }

  function setSession(userId: string | null, nextMode: ActiveMode = "learner") {
    ensure(userId === null || db.accounts.some(a => a.id === userId), "NOT_FOUND");
    privateRetries.clear();
    loginPassword = undefined;
    if (currentUserId && !userId) google.modes.set(currentUserId, mode());
    google.clear();
    currentUserId = userId;
    activeMode = nextMode;
    generation++;
  }

  async function run<T>(op: Operation, handle: (ctx: Context) => T, input?: MutationInput, afterCommit?: (data: T) => void): ServiceResponse<T> {
    // Invalidate earlier calls at the start of a session transition, before simulated latency.
    if (op === "auth.logout" || op === "auth.login") generation++;
    const started = generation;
    try {
      const requestMode = mode();
      if (config.delay > 0) await new Promise(resolve => setTimeout(resolve, config.delay));
      ensure(started === generation, "UNAUTHORIZED");
      ensure(requestMode === mode(), "FORBIDDEN");
      ensure(!config.offline, "OFFLINE");
      ensure(!config.networkError, "NETWORK_ERROR");
      const forced = config.errors[op];
      if (forced) throw new MockError(forced);
      ensure(currentUserId || (op.startsWith("auth.") && op !== "auth.getCurrentAccount" && op !== "auth.logout"),
        "UNAUTHORIZED");
      const userId = currentUserId ?? "";
      const cache = /^(auth|profile)\./.test(op) ? privateRetries : retries;
      const key = JSON.stringify([userId, op, input?.requestId, cache === privateRetries ? generation : 0]);
      // Never put credentials or OTP values in the retry log.
      const fingerprint = input ? JSON.stringify(input, (k, v) =>
        /password|otp|proof/i.test(k) ? undefined : v) : "";
      if (input) ensure(input.requestId?.trim());
      // Google transitions are single-use. Replaying cached steps could resurrect a cancelled challenge.
      if (input && op !== "auth.google") {
        const prior = cache.get(key);
        if (prior) {
          // A cached reply must not bypass ownership checks after a role change.
          ensure(prior.mode === requestMode || (/^(auth|profile|settings)\./.test(op) &&
            !(op === "profile.saveTutorProfile" && ("tutorId" in input || "expectedTutorId" in input))), "FORBIDDEN");
          ensure(prior.fingerprint === fingerprint, "INVALID_STATE");
          return { ok: true, data: JSON.parse(prior.result).data };
        }
      }
      // No await from here to commit. Concurrent accepts recheck the latest committed state.
      const instant = now();
      syncMonth(instant);
      const state = input ? copy(db) : db;
      const result = handle({ db: state, userId, mode: requestMode, now: instant });
      const data = copy(result);
      if (input) {
        const serialized = JSON.stringify({ data });
        db = copy(state);
        if (op !== "auth.google") cache.set(key, { fingerprint, result: serialized, mode: requestMode });
      }
      afterCommit?.(data);
      if (input) {
        try { options.onMutation?.(op); } catch { /* Observers cannot roll back a committed mutation. */ }
      }
      return { ok: true, data };
    } catch (error) {
      const { code, message, field } = error instanceof MockError ? error : new MockError("UNKNOWN_ERROR");
      return { ok: false, error: { code, message, ...(field && { fieldErrors: { [field]: [message] } }), retryable: code === "OFFLINE" || code === "NETWORK_ERROR" } };
    }
  }

  return {
    run, config, now, setSession, google,
    passwords: {
      acceptsLogin: (id: string, value: string) => !google.only.has(id) && (!credentials.has(id) || credentials.get(id) === value),
      verifiesLink: (id: string, value: string) => !google.only.has(id) && (credentials.get(id) ?? linkFixturePassword) === value,
      rememberLogin(value: string) { loginPassword = value; },
      matchesCurrent: (id: string, value: string) => !google.only.has(id) && (credentials.get(id) ?? loginPassword ?? (google.access(id) ? linkFixturePassword : undefined)) === value,
      replace(id: string, value: string) {
        credentials.set(id, value);
        if (currentUserId === id) loginPassword = undefined;
      },
      pending(key: string, value: string) { registrations.set(key, value); },
      resend(key: string, next: string) {
        const value = registrations.get(key);
        if (value) registrations.set(next, value);
        registrations.delete(key);
      },
      activate(key: string, id: string) {
        const value = registrations.get(key);
        if (value) credentials.set(id, value);
        registrations.delete(key);
      },
    },
    get developmentAreas() { return copy(db.locations); },
    get currentUserId() { return currentUserId; },
    get activeMode() { return mode(); },
    setMode(next: ActiveMode) { activeMode = next; generation++; },
    resetSession() { setSession(demo); },
    setTime(value: Date | string) { fixed = mockClock(value).now; syncMonth(fixed); },
    snapshot: () => copy(db),
    reset() {
      credentials.clear();
      registrations.clear();
      retries.clear();
      months.clear();
      db = copy(seed);
      fixed = options.referenceTime === undefined ? undefined : dataset.referenceTime;
      setSession(initialUser);
      google.reset();
    },
  };
}

export type MockStore = ReturnType<typeof createMockStore>;
