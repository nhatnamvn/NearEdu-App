import type * as Location from "expo-location";
import type { SessionSummary, Coordinates, AttendanceResult } from "../../../types/domain";
import type { ActiveMode } from "../../../shared/navigation/types";
import type { Services } from "../../../services/createServices";
import type { ServiceError } from "../../../types/common";
import { currentFix, permissionState } from "../../../services/deviceLocation";
import { attendanceRadiusM, distanceMeters } from "../../../services/geography";
import { validPoint } from "../../discovery/utils/mapBridge";

export type PermissionState = Awaited<ReturnType<typeof permissionState>>;
export type Fix = { state: "near" | "far"; point: Coordinates; distance: number; accuracy?: number; timestamp: number };
export type PositionState = Fix | { state: PermissionState | "stale" | "imprecise" | "missing" };
type Device = Parameters<typeof currentFix>[0];

export function participantRecord(session: SessionSummary, mode: ActiveMode) {
  const person = session.participants.find(p => p.mode === mode);
  return session.attendance.find(a => a.userId === person?.userId && a.sessionId === session.id);
}

export function personalCompletion(session: SessionSummary, mode: ActiveMode) {
  const record = participantRecord(session, mode);
  return (session.state === "completed" || session.state === "in_progress") &&
    !session.absentMode && record?.status === "checked_out" && !!record.checkedInAt && !!record.checkedOutAt;
}

export function nextAction(session: SessionSummary, mode: ActiveMode) {
  if (session.closedAt || session.absentMode || !["confirmed","in_progress"].includes(session.state)) return;
  const self = participantRecord(session, mode);
  if (self?.status === "not_checked_in" && session.canCheckIn) return "checkIn";
  if (self?.status === "checked_in" && session.canCheckOut) return "checkOut";
}

// Technical quality guards, independent of the service's attendance window.
export async function locateForAttendance(device: Device, accuracy: Location.Accuracy, meeting: Coordinates,
  timeoutMs?: number): Promise<PositionState> {
  if (!validPoint(meeting)) return { state: "missing" };
  const permission = await permissionState(device);
  if (permission !== "granted") return { state: permission };
  try {
    const { coords, timestamp } = await currentFix(device, accuracy, timeoutMs);
    if (!validPoint(coords)) return { state: "failed" };
    if (!Number.isFinite(timestamp) || Math.abs(Date.now() - timestamp) > 30000) return { state: "stale" };
    const quality = coords.accuracy;
    if (quality != null && (!Number.isFinite(quality) || quality < 0 || quality > 100)) return { state: "imprecise" };
    const point = { latitude: coords.latitude, longitude: coords.longitude };
    const distance = distanceMeters(point, meeting);
    return { state: distance < attendanceRadiusM ? "near" : "far", distance, point, accuracy: quality ?? undefined, timestamp };
  } catch { return { state: "failed" }; }
}

type Result = {
  position: PositionState;
  record?: AttendanceResult["record"];
  latest?: SessionSummary;
  error?: ServiceError;
};

export async function submitAttendance(services: Pick<Services, "attendance" | "session">, session: SessionSummary,
  mode: ActiveMode, locate: () => Promise<PositionState>, active: () => boolean, requestId: string): Promise<Result | undefined> {
  const self = participantRecord(session, mode);
  const action = nextAction(session, mode);
  if (!self || !action || !active()) return;
  const position = await locate();
  if (!active() || position.state !== "near") return { position };
  const input = { requestId, sessionId: session.id, expectedVersion: self.version, position: position.point,
    accuracyM: position.accuracy, expectedParticipant: { userId: self.userId, mode } };
  let error: ServiceError;
  try {
    const result = await services.attendance[action](input);
    if (result.ok) return { position, record: result.data.record };
    error = result.error;
  } catch {
    error = { code: "NETWORK_ERROR", message: "Kết nối bị gián đoạn. Hãy kiểm tra lại trạng thái.", retryable: true };
  }
  // Reconcile a lost reply or a conflicting change with a read, never another write.
  if (!active()) return;
  try {
    const response = await services.session.getSessionDetail(session.id,mode);
    if (response.ok) {
      const latest = response.data;
      const updated = participantRecord(latest, mode);
      if (updated?.userId !== self.userId) return;
      const confirmed = action === "checkIn" ? !!updated.checkedInAt : personalCompletion(latest, mode);
      return confirmed ? { position, latest, record: updated } : { position, latest, error };
    }
  } catch { /* Retain the mutation error. */ }
  return { position, error };
}
