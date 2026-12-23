import type { MutationInput } from "../../types/common";
import type { TutorSetupInput, UpdateAvailabilityInput, VerificationDocument } from "../../types/domain";
import { compareSlots, slotIssue, teachingArea } from "../../services/tutorRules";
import { isLocalPhoto } from "../../services/evidence";
import { nextId, type Context } from "./createMockStore";
import { ensure, revision } from "./common";
import { weekly } from "./availability";
import { ownTutor } from "./mockSelectors";

export function saveArea(c: Context, input: TutorSetupInput, previousId?: string) {
  const area = teachingArea(input.area?.approximatePoint, input.area?.label);
  ensure(area);
  const old = c.db.locations.find(row => row.areaId === previousId);
  if (previousId && old && old.label === input.area.label && old.approximatePoint.latitude === input.area.approximatePoint.latitude &&
    old.approximatePoint.longitude === input.area.approximatePoint.longitude) return previousId;
  if (old && previousId?.startsWith("area-mock-") && c.db.tutors.filter(t => t.areaId === previousId).length === 1) {
    c.db.locations[c.db.locations.indexOf(old)] = { ...area, areaId: previousId };
    return previousId;
  }
  // Never rewrite a shared public anchor used by other tutors.
  const areaId = nextId(c.db, "area");
  c.db.locations.push({ ...area, areaId });
  return areaId;
}

export function saveWeek(c: Context, input: UpdateAvailabilityInput) {
  const w = weekly(c, ownTutor(c).id);
  const issue = slotIssue(input.slots);
  ensure(!issue, issue === "overlap" ? "SLOT_CONFLICT" : "VALIDATION_ERROR");
  const slots = [...input.slots].sort(compareSlots).map(({ weekday, startMinute, endMinute }) => {
    const old = w.slots.find(s => s.weekday === weekday && s.startMinute === startMinute && s.endMinute === endMinute);
    return { id: old?.id ?? nextId(c.db, "slot"), weekday, startMinute, endMinute };
  });
  const updated = { ...w, slots, version: revision(input, w) };
  c.db.weekly[c.db.weekly.indexOf(w)] = updated;
  return updated;
}

export function submitDocuments(c: Context, input: MutationInput, documents: VerificationDocument[]) {
  const tutor = ownTutor(c);
  const previous = c.db.verifications.findLast(v => v.tutorId === tutor.id);
  ensure(!previous || previous.status === "rejected", "INVALID_STATE");
  ensure(documents.length && documents.every(d => d.id.trim()) &&
    new Set(documents.map(d => d.id)).size === documents.length);
  const v = { id: nextId(c.db, "verification"), tutorId: tutor.id, status: "pending" as const,
    version: revision(input, previous), submittedAt: c.now, documents };
  c.db.verifications.push(v);
  return v;
}

export function savePhoto(c: Context, photo: NonNullable<TutorSetupInput["photo"]>, requestId: string) {
  ensure(isLocalPhoto(photo) && ["student_card","degree"].includes(photo.kind));
  ensure(!c.db.accounts.some(a => a.avatarUrl === photo.localUri) &&
    !c.db.appeals.some(a => a.evidence.some(e => e.localUri === photo.localUri)) &&
    !c.db.verifications.some(v => v.documents.some(d => d.localUri === photo.localUri)));
  submitDocuments(c, { requestId },
    [{ id: nextId(c.db, "document"), kind: photo.kind, localUri: photo.localUri }]);
}
