import type { Services } from "@/services";
import type { ActiveMode } from "@/shared/navigation/types";
import type { ServiceError } from "@/types/common";
import { matches, prefix } from "./reminders";

type Failure = "retry" | "denied" | "invalid";
type Scope = { signedIn: boolean; mode: ActiveMode; ready: boolean };
type Effects = {
  prompt: (attempt: number | null) => void;
  notice: (reason: "denied" | "invalid") => void;
  navigate: (mode: ActiveMode, sessionId: string) => void;
};

function failure(error: ServiceError): Failure {
  if (error.code === "FORBIDDEN" || error.code === "UNAUTHORIZED") return "denied";
  if (error.code === "NOT_FOUND" || error.code === "INVALID_STATE") return "invalid";
  return "retry";
}

async function verify(api: Services, id: string, mode: ActiveMode, current: () => boolean) {
  const account = await api.auth.getCurrentAccount();
  if (!current()) return;
  if (!account.ok) return failure(account.error);
  const owner = account.data.id;
  if (!id.startsWith(prefix + encodeURIComponent(owner) + "|" + mode + "|")) return "denied";

  const plan = await api.settings.getReminderPlan();
  if (!current()) return;
  if (!plan.ok) return failure(plan.error);
  if (plan.data.settings.userId !== owner) return "denied";
  if (!plan.data.complete) return "retry";
  const row = matches(plan.data, id, mode);
  if (!row) return "invalid";

  const detail = await api.session.getSessionDetail(row.sessionId, mode);
  if (!current()) return;
  if (!detail.ok) return failure(detail.error);
  const s = detail.data;
  if (!s.participants.some(p => p.userId === owner && p.mode === mode)) return "denied";
  const self = s.attendance.find(a => a.userId === owner);
  if (s.id !== row.sessionId || s.closedAt || s.absentMode || s.cancellation ||
      (s.state !== "confirmed" && s.state !== "in_progress") || !self || self.checkedOutAt ||
      (row.kind === "check-in" ? self.checkedInAt || s.checkInOpensAt !== row.at : s.checkOutOpensAt !== row.at))
    return "invalid";
  return { sessionId: s.id };
}

// One pending tap per runtime. A newer tap supersedes both the request and its dialog.
export function createReminderOpen(api: Services, effects: Effects) {
  const retired = new Set<string>();
  let scope: Scope | undefined;
  let pending: string | undefined;
  let revision = 0;
  let prompt: number | null = null;
  let mounted = false;

  function retire() {
    ++revision;
    if (pending) retired.add(pending);
    pending = undefined;
    if (prompt !== null) effects.prompt(null);
    prompt = null;
  }

  function start() {
    if (!mounted || !scope?.signedIn || !scope.ready || !pending || prompt !== null) return;
    const { mode } = scope;
    const attempt = ++revision;
    const current = () => mounted && attempt === revision;
    void verify(api, pending, mode, current).catch(() => "retry" as const).then(result => {
      if (!current() || !result) return;
      if (result === "retry") {
        prompt = attempt;
        effects.prompt(attempt);
        return;
      }
      retire();
      if (typeof result === "string") effects.notice(result);
      else effects.navigate(mode, result.sessionId);
    });
  }

  return {
    bind(next: Scope) {
      mounted = true;
      if (scope?.signedIn && (!next.signedIn || scope.mode !== next.mode)) retire();
      scope = next;
      start();
      return () => { mounted = false; ++revision; };
    },
    receive(id: string) {
      if (!mounted || id === pending || retired.has(id)) return;
      retire();
      pending = id;
      start();
    },
    decide(attempt: number, retry: boolean) {
      if (!mounted || prompt !== attempt) return;
      if (!retry) return retire();
      prompt = null;
      effects.prompt(null);
      start();
    },
  };
}
