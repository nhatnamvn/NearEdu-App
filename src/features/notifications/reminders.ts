import type { AttendanceReminder, ReminderPlan } from "@/types/domain";

import type { AuthStatus } from "../auth/utils/destination";

export function syncIntent(status: AuthStatus) {
  if (status === "signedOut") return "clear";
  return status === "signedIn" ? "sync" : "wait";
}

export const prefix = "nearedu.attendance.";
export const keyOf = (r: AttendanceReminder) => prefix +
  [r.userId,r.mode,r.sessionId,r.kind,r.at].map(encodeURIComponent).join("|");

export interface ReminderDevice {
  list(): Promise<string[]>;
  cancel(id:string): Promise<void>;
  schedule(r:AttendanceReminder): Promise<string>;
}

export function matches(plan:ReminderPlan, id:string, mode:string) {
  return plan.settings.reminders.remindersEnabled && plan.reminders.find(r =>
    r.mode === mode && r.userId === plan.settings.userId && keyOf(r) === id);
}

// The OS queue survives process restarts. Only manage identifiers from this namespace.
export async function reconcile(device:ReminderDevice, plan?:ReminderPlan, now=Date.now()) {
  const wanted = new Map<string,AttendanceReminder>();
  if (plan?.settings.reminders.remindersEnabled) {
    for (const r of plan.reminders) {
      if (r.userId === plan.settings.userId && Date.parse(r.at)>now) wanted.set(keyOf(r),r);
    }
  }
  const existing = new Set(await device.list());
  const stale = [...existing].filter(id=>id.startsWith(prefix) && !wanted.has(id));
  const removed = await Promise.allSettled(stale.map(id=>device.cancel(id)));
  if (removed.some(r=>r.status==="rejected")) throw Error("cancel");
  for (const [id,r] of wanted) {
    if (!existing.has(id) && await device.schedule(r)!==id) throw Error("identifier");
  }
  const actual = new Set((await device.list()).filter(id=>id.startsWith(prefix)));
  if (actual.size!==wanted.size || [...wanted.keys()].some(id=>!actual.has(id))) throw Error("sync");
}
