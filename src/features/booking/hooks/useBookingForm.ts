import { useEffect, useState } from "react";
import { Keyboard } from "react-native";
import { useToast } from "@/shared/components";
import { useTutorDetail } from "@/features/tutor/hooks/useTutorDetail";
import type { ServiceError } from "@/types/common";
import { suggestedSubject, validateDraft, type Draft } from "../utils/booking";
import { useBookingAvailability } from "./useBookingAvailability";
import { useCreateBooking } from "./useCreateBooking";

const initial: Draft = { subjectId: "", date: "", startAt: "", duration: 60,
  label: "", directions: "", note: "" };

export function useBookingForm(tutorId: string, subjectId?: string) {
  const tutor = useTutorDetail(tutorId);
  const profile = tutor.data;
  const [fields, setDraft] = useState(initial);
  const suggestion = profile && suggestedSubject(profile, subjectId);
  const draft = fields.subjectId || !suggestion ? fields : { ...fields, subjectId: suggestion };
  const subjectUnavailable = !!subjectId && !!profile && !suggestion && !fields.subjectId;
  const [confirm, setConfirm] = useState(false);
  const [notice, setNotice] = useState("");
  const { showToast } = useToast();
  const mutation = useCreateBooking();
  const calendar = useBookingAvailability(profile?.canBook ? tutorId : "", draft.duration);
  const times = calendar.days?.find(day => day.date === draft.date)?.times ?? [];
  const validation = profile && validateDraft(profile, draft, times);
  const dirty = Object.keys(initial).some(k => fields[k as keyof Draft] !== initial[k as keyof Draft]) || !!draft.point;
  const ready = !!validation?.input && !tutor.loading && !mutation.sending;
  const dayExpired = !!draft.date && draft.date < calendar.today;
  const expired = !!draft.startAt && !!calendar.days && !times.includes(draft.startAt);

  useEffect(() => {
    if ((!expired && !dayExpired) || mutation.sending || mutation.created) return;
    setConfirm(false);
    setDraft(old => ({ ...old, date: dayExpired ? "" : old.date, startAt: "" }));
    setNotice(dayExpired ? "Ngày đã chọn đã qua. Vui lòng chọn lại ngày và giờ." :
      "Giờ đã chọn không còn phù hợp. Vui lòng chọn lại giờ.");
  }, [expired, dayExpired, mutation.sending, mutation.created]);

  function update(patch: Partial<Draft>) {
    setNotice("");
    setDraft(old => ({ ...old, ...patch }));
  }

  function handleFailure(error: ServiceError) {
    setConfirm(false);
    let message = error.message;
    switch (error.code) {
      case "SLOT_CONFLICT":
      case "DUPLICATE_BOOKING":
      case "INVALID_STATE":
        update({ startAt: "" });
        calendar.reload();
        if (error.code === "INVALID_STATE") tutor.retry();
        if (error.code === "SLOT_CONFLICT") message = "Khung giờ này không còn trống. Vui lòng chọn giờ khác.";
        break;
      case "PRICE_CHANGED":
      case "VALIDATION_ERROR":
      case "FORBIDDEN":
      case "REPUTATION_BLOCKED":
      case "NOT_FOUND":
        tutor.retry();
        break;
    }
    setNotice(message);
    showToast({ type: "error", title: message });
  }

  function send() {
    if (!confirm || !ready || !validation?.input) return;
    void mutation.submit(validation.input, handleFailure);
  }
  return { tutor, profile, subjectUnavailable, draft, update, calendar, times, validation, dirty, ready, notice,
    confirm, close: () => { if (!mutation.sending) setConfirm(false); },
    review: () => { if (ready) { Keyboard.dismiss(); setConfirm(true); } },
    send, sending: mutation.sending, created: mutation.created };
}

export type BookingForm = ReturnType<typeof useBookingForm>;
