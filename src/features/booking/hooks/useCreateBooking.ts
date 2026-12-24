import { useEffect, useRef, useState } from "react";
import { useServices } from "@/features/auth/providers/AuthProvider";
import type { ServiceError } from "@/types/common";
import type { BookingRequest, CreateBookingInput } from "@/types/domain";

let sequence = 0;
type Selection = Omit<CreateBookingInput, "requestId">;

export function useCreateBooking() {
  const { booking } = useServices();
  const [sending, setSending] = useState(false);
  const [created, setCreated] = useState<BookingRequest>();
  const pending = useRef(false);
  const mounted = useRef(true);
  const last = useRef<{ selection: Selection; id: string } | undefined>(undefined);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  async function submit(selection: Selection, fail: (error: ServiceError) => void) {
    if (pending.current || created) return;
    pending.current = true;
    setSending(true);
    // Manual retry of an unchanged intent reuses the idempotency key.
    if (!last.current || JSON.stringify(last.current.selection) !== JSON.stringify(selection)) {
      last.current = { selection, id: "booking-" + Date.now() + "-" + ++sequence };
    }
    try {
      const response = await booking.createBooking({ ...selection, requestId: last.current.id });
      if (!mounted.current) return;
      if (response.ok) setCreated(response.data);
      else fail(response.error);
    } catch {
      if (mounted.current) fail({ code: "NETWORK_ERROR", message: "Kết nối bị gián đoạn. Vui lòng thử lại.", retryable: true });
    } finally {
      pending.current = false;
      if (mounted.current) setSending(false);
    }
  }
  return { created, sending, submit };
}
