import type { SessionSummary } from "../../../types/domain";

export function calendarKey(data: SessionSummary, userId: string) {
  // Include the start instant because development seeds reuse ids across calendar weeks.
  return "near.calendar." + userId + "." + data.id + "." + Date.parse(data.booking.startAt);
}

export function eventDetails(data: SessionSummary, mode: "learner" | "tutor" = "learner") {
  const { meetingPlace, startAt, endAt } = data.booking;
  const other = data.participants.find(p => p.mode !== mode);
  return {
    title: [data.subjectName || (mode === "tutor" ? "Buổi dạy" : "Buổi học"), other?.displayName].filter(Boolean).join(" · "),
    startDate: new Date(startAt), endDate: new Date(endAt), timeZone: "Asia/Ho_Chi_Minh",
    location: [meetingPlace.label, meetingPlace.directionsNote].filter(Boolean).join(" · "),
  };
}

// A previous create may have succeeded even if its response never reached JS.
// When no binding survived, match only the marker persisted before that write.
export async function recoverEvent(
  calendars: readonly {listEvents:(start:Date,end:Date)=>Promise<readonly {notes?:string|null;id:string}[]>}[],
  start:Date,end:Date,marker:string,
) {
  for (const item of calendars) {
    const events=await item.listEvents(start,end);
    const match=events.find(event=>event.notes===marker);
    if (match) return match.id;
  }
  throw Error("unconfirmed");
}

// A failed storage write must not trigger a second native create in this process.
const unbound = new Map<string,string>();
const saving = new Map<string, Promise<string>>();
export function saveOnce(key: string, read: () => Promise<string | null>, create: () => Promise<string>,
  remember: (id: string) => Promise<void>) {
  const pending = saving.get(key);
  if (pending) return pending;
  const task = (async () => {
    const saved = await read();
    if (saved) {
      unbound.delete(key);
      return saved;
    }
    const id = unbound.get(key) ?? await create();
    if (!id) throw Error("missing event id");
    unbound.set(key,id);
    await remember(id);
    unbound.delete(key);
    return id;
  })().finally(() => saving.delete(key));
  saving.set(key, task);
  return task;
}
