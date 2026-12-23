import { useCallback, useRef, useState } from "react";
import { useFocusEffect } from "expo-router";
import { useServices } from "@/features/auth/providers/AuthProvider";
import type { LearnerProfile } from "@/types/domain";
import type { ServiceError } from "@/types/common";

export function profileError(error: ServiceError, fallback: string) {
  switch (error.code) {
    case "OFFLINE": return "Thiết bị đang ngoại tuyến. Vui lòng kết nối mạng rồi thử lại.";
    case "NETWORK_ERROR": return "Kết nối bị gián đoạn. Vui lòng thử lại.";
    case "UNAUTHORIZED": return "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.";
    case "FORBIDDEN": return "Bạn không có quyền thực hiện thao tác này.";
    case "INVALID_STATE": return "Thông tin đã thay đổi. Vui lòng mở lại hồ sơ.";
    default: return fallback;
  }
}

export function useCurrentProfile(withMenu = false) {
  const api = useServices();
  const sequence = useRef(0);
  const [data, setData] = useState<LearnerProfile>();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const refresh = useCallback(async () => {
    const id = ++sequence.current;
    setLoading(true);
    setError("");
    try {
      const result = await api.profile.getMyProfile();
      if (sequence.current !== id) return;
      if (!result.ok) {
        setData(undefined);
        setError(profileError(result.error, result.error.code === "NOT_FOUND" ?
          "Không tìm thấy tài khoản." : "Không thể tải hồ sơ. Vui lòng thử lại."));
        return;
      }
      const { account, learnerReputation } = result.data;
      if (withMenu && (!learnerReputation || learnerReputation.userId !== account.id || learnerReputation.mode !== "learner")) {
        setData(undefined);
        setError("Không tải được uy tín học viên. Vui lòng thử lại.");
        return;
      }
      setData(result.data);
    } catch {
      if (sequence.current === id) { setData(undefined); setError("Không thể tải hồ sơ. Vui lòng thử lại."); }
    } finally {
      if (sequence.current === id) setLoading(false);
    }
  }, [api, withMenu]);

  useFocusEffect(useCallback(() => {
    void refresh();
    return () => { sequence.current++; };
  }, [refresh]));
  return { data, error, loading, refresh };
}
