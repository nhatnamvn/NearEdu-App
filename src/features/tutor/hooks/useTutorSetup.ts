import { router } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { BackHandler, Keyboard } from "react-native";
import { useAuth, useServices } from "@/features/auth/providers/AuthProvider";
import { requestId } from "@/features/auth/utils/validation";
import { runOnce } from "@/features/auth/utils/runOnce";
import { profileError } from "@/features/profile/useCurrentProfile";
import { useToast } from "@/shared/components";
import { canReadPhotos, usePhotoPicker } from "@/shared/hooks/usePhotoPicker";
import { findAvailabilityConflicts, initialDraft, loadSetup, setupInput, validateSetup, type SetupData, type SetupDraft } from "../utils/setup";

export type SetupSection = "all" | "profile" | "availability" | "verification";

export function useTutorSetup(sectionParam?: string) {
  const api = useServices();
  const { applyMode, tutorActive } = useAuth();
  const { showToast } = useToast();
  const [attempt, retry] = useState(0);
  const [data, setData] = useState<SetupData>();
  const [draft, setDraft] = useState<SetupDraft>();
  const [failure, setFailure] = useState("");
  const [error, setError] = useState("");
  const [errors, setErrors] = useState<Partial<ReturnType<typeof validateSetup>>>({});
  const [saving, setSaving] = useState(false);
  const [discard, setDiscard] = useState(false);
  const [slotWarning, setSlotWarning] = useState<{ message: string; reveal: (key: string) => void }>();
  const [activated, setActivated] = useState(false);
  const picker = usePhotoPicker();
  const alive = useRef(false);
  const lock = useRef(false);
  const request = useRef<string | null>(null);
  const editing = data ? !!data.tutor?.activatedAt : tutorActive;
  const section: SetupSection =
    editing && (sectionParam === "profile" || sectionParam === "availability" || sectionParam === "verification")
      ? sectionParam
      : "all";
  const dirty = (() => {
    if (!data || !draft) return false;
    const base = initialDraft(data);
    if (section === "verification") return !!draft.photo;
    if (section === "availability") return JSON.stringify(base.slots) !== JSON.stringify(draft.slots);
    if (section === "profile") {
      return JSON.stringify({ ...base, slots: [], photo: undefined }) !== JSON.stringify({ ...draft, slots: [], photo: undefined });
    }
    return JSON.stringify(base) !== JSON.stringify(draft);
  })();
  const busy = saving || picker.busy;
  useEffect(() => {
    let live = true;
    alive.current = true;
    setFailure("");
    loadSetup(api, () => live).then(result => {
      if (!live) return;
      if (!result.ok) return setFailure(profileError(result.error, "Không tải được hồ sơ giảng dạy. Vui lòng thử lại."));
      setData(result.data);
      setDraft(initialDraft(result.data));
    }).catch(() => { if (live) setFailure("Không tải được hồ sơ giảng dạy. Vui lòng thử lại."); });
    return () => { live = false; alive.current = false; };
  }, [api, attempt]);

  useEffect(() => {
    if (activated && tutorActive) router.replace("/tutor");
  }, [activated, tutorActive]);

  function change(patch: Partial<SetupDraft>) {
    request.current = null;
    setSlotWarning(undefined);
    setDraft(old => old && { ...old, ...patch });
    setError("");
    setErrors(old => ({ ...old, ...Object.fromEntries(Object.keys(patch).map(key => [key, undefined])) }));
  }

  function leave() {
    setDiscard(false);
    if (editing && tutorActive) {
      if (router.canGoBack()) router.back();
      else router.replace("/tutor/profile");
    } else if (!applyMode("learner")) setError("Chưa thể quay về Học viên. Vui lòng thử lại.");
  }

  function back() {
    if (busy || lock.current) return;
    Keyboard.dismiss();
    if (dirty) setDiscard(true);
    else leave();
  }
  useEffect(() => {
    const listener = BackHandler.addEventListener("hardwareBackPress", () => { back(); return true; });
    return () => listener.remove();
  });

  function submit(reveal: (key: string) => void, skipConflictCheck = false) {
    if (!draft || !data || busy) return;
    Keyboard.dismiss();
    const allIssues = validateSetup(draft, data.subjects);
    const issues: Partial<ReturnType<typeof validateSetup>> =
      section === "profile"
        ? {
            school: allIssues.school,
            major: allIssues.major,
            bio: allIssues.bio,
            fee: allIssues.fee,
            subjectIds: allIssues.subjectIds,
            area: allIssues.area,
          }
        : section === "availability"
          ? { slots: allIssues.slots }
          : section === "verification"
            ? { photo: allIssues.photo ?? (!draft.photo ? "Vui lòng chụp hoặc chọn ảnh minh chứng." : undefined) }
            : allIssues;
    setErrors(issues);
    const first = Object.entries(issues).find(([,value]) => value);
    if (first) return reveal(first[0]);
    void runOnce(lock, async () => {
      setSaving(true);
      setError("");
      try {
        const slotsChanged = JSON.stringify(initialDraft(data).slots) !== JSON.stringify(draft.slots);
        if (!skipConflictCheck && editing && data.tutor && (section === "availability" || section === "all") && slotsChanged) {
          const [upcomingRes, pendingRes] = await Promise.all([
            api.session.getMySessions({ mode: "tutor", group: "upcoming", limit: 50 }),
            api.booking.getIncomingRequests({ limit: 50 }),
          ]);
          if (!alive.current) return;
          if (!upcomingRes.ok) {
            setError(profileError(upcomingRes.error, "Chưa kiểm tra được lịch đã đặt. Vui lòng thử lại."));
            return;
          }
          if (!pendingRes.ok) {
            setError(profileError(pendingRes.error, "Chưa kiểm tra được lịch đã đặt. Vui lòng thử lại."));
            return;
          }
          const conflicts = findAvailabilityConflicts(draft.slots, upcomingRes.data.items, pendingRes.data.items);
          if (conflicts.length > 0) {
            setSlotWarning({
              reveal,
              message: [
                "Bạn đang có lịch sắp tới nằm ngoài khung giờ vừa chỉnh:",
                "",
                ...conflicts.map((c) => c.summary),
                "",
                "Lịch rảnh mới chỉ áp dụng cho lượt đặt mới; các buổi đã nhận vẫn giữ nguyên (nếu không dạy được, bạn cần vào chi tiết buổi học để hủy riêng). Bạn vẫn muốn lưu lịch mới chứ?",
              ].join("\n"),
            });
            return;
          }
        }
        if (section === "verification") {
          const picked = draft.photo;
          if (!picked || !data.tutor) {
            setError("Vui lòng chọn ảnh minh chứng hợp lệ.");
            return;
          }
          if (!await canReadPhotos([picked])) {
            setError("Không đọc được ảnh xác minh. Vui lòng chọn lại.");
            return;
          }
          if (!alive.current) return;
          request.current ??= requestId();
          const res = await api.verification.submitVerification({
            expectedVersion: data.verification?.version,
            assetIds: [picked.localUri],
            requestId: request.current,
          });
          if (!alive.current) return;
          if (!res.ok) {
            setError(profileError(res.error, "Chưa gửi được minh chứng. Hãy kiểm tra ảnh và thử lại."));
            return;
          }
          showToast({ type: "success", title: "Đã gửi minh chứng · Đang chờ Admin duyệt" });
          leave();
          return;
        }

        if (section === "availability") {
          if (!data.tutor) return;
          request.current ??= requestId();
          const res = await api.availability.saveWeekly({
            expectedVersion: data.week?.version,
            slots: draft.slots,
            requestId: request.current,
          });
          if (!alive.current) return;
          if (!res.ok) {
            const msg = res.error.code === "SLOT_CONFLICT"
              ? "Vui lòng kiểm tra các khung giờ bị trùng."
              : "Chưa lưu được lịch rảnh. Vui lòng thử lại.";
            setError(profileError(res.error, msg));
            return;
          }
          showToast({ type: "success", title: "Đã lưu lịch rảnh hàng tuần" });
          leave();
          return;
        }

        if (section === "all" && draft.photo && !await canReadPhotos([draft.photo])) {
          setError("Không đọc được ảnh xác minh. Vui lòng chọn lại.");
          return;
        }
        if (!alive.current) return;
        request.current ??= requestId();
        const payloadDraft = section === "profile" ? { ...draft, photo: undefined } : draft;
        const result = await api.profile.saveTutorProfile(setupInput(data, payloadDraft, request.current));
        if (!alive.current) return;
        if (!result.ok) {
          const code = result.error.code;
          const message = code === "REPUTATION_BLOCKED" ? "Uy tín gia sư đang bị hạn chế. Bạn chưa thể bật nhận lớp." :
            code === "INVALID_STATE" ? "Hồ sơ hoặc yêu cầu xác minh đã thay đổi. Hãy mở lại hồ sơ." :
            code === "SLOT_CONFLICT" ? "Vui lòng kiểm tra các khung giờ bị trùng." :
            "Chưa lưu được hồ sơ. Hãy kiểm tra thông tin và thử lại.";
          setError(profileError(result.error, message));
          return;
        }
        if (!result.data.activatedAt || result.data.userId !== data.account.id) {
          setError("Không xác nhận được trạng thái kích hoạt. Vui lòng mở lại hồ sơ.");
          return;
        }
        if (editing) {
          showToast({ type: "success", title: "Đã lưu hồ sơ giảng dạy thành công" });
          leave();
        } else if (applyMode("tutor", true)) {
          setActivated(true);
          showToast({ type: "success", title: "Đã kích hoạt Chế độ Gia sư",
            message: draft.photo ? "Thẻ xác minh đang chờ duyệt." : undefined });
        } else setError("Đã lưu hồ sơ nhưng chưa chuyển được chế độ. Vui lòng thử lại.");
      } catch {
        if (alive.current) setError("Không thể hoàn tất việc lưu hồ sơ. Vui lòng thử lại.");
      } finally { if (alive.current) setSaving(false); }
    });
  }

  const reload = useCallback(() => retry(n => n + 1), []);
  function confirmSlotWarning() {
    const target = slotWarning;
    setSlotWarning(undefined);
    if (target) submit(target.reveal, true);
  }
  return { data, draft, change, errors, error, failure, editing, section, busy, dirty, picker, back, submit, reload,
    leave, discard, cancelDiscard: () => setDiscard(false),
    slotWarning: slotWarning?.message,
    cancelSlotWarning: () => setSlotWarning(undefined),
    confirmSlotWarning };
}
