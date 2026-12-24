import { useEffect, useRef, useState } from "react";
import { useServices } from "@/features/auth/providers/AuthProvider";
import { useToast } from "@/shared/components";
import type { LearnerLesson } from "@/types/domain";
import { actions } from "../utils/schedule";

export function useWithdrawBooking(invalidate: (id: string, withdrawn: boolean) => void) {
  const { booking } = useServices();
  const { showToast } = useToast();
  const [selected, setSelected] = useState<LearnerLesson>();
  const [loading, setLoading] = useState(false);
  const busy = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  async function confirm() {
    if (busy.current || !selected || !actions(selected).withdraw) return;
    busy.current = true;
    setLoading(true);
    const { id, version } = selected;
    try {
      const result = await booking.withdrawBooking({ bookingId: id, expectedVersion: version,
        requestId: "withdraw-" + id + "-" + version });
      if (!mounted.current) return;
      if (result.ok) {
        setSelected(undefined);
        invalidate(id, true);
        showToast({ type: "success", title: "Đã rút yêu cầu" });
      } else if (["INVALID_STATE", "NOT_FOUND", "FORBIDDEN", "UNAUTHORIZED"].includes(result.error.code)) {
        setSelected(undefined);
        invalidate(id, false);
        showToast({ type: "error", title: "Yêu cầu không còn chờ xác nhận. Vui lòng kiểm tra lại lịch học." });
      } else showToast({ type: "error", title: result.error.message });
    } catch {
      if (mounted.current) showToast({ type: "error", title: "Không thể rút yêu cầu. Hãy thử lại." });
    } finally {
      busy.current = false;
      if (mounted.current) setLoading(false);
    }
  }

  return { selected, loading, confirm, open: setSelected, close: () => { if (!busy.current) setSelected(undefined); } };
}
