import { useState } from "react";
import { appendPhotos, maxImages, removePhoto } from "@/services/evidence";
import { usePhotoPicker } from "@/shared/hooks/usePhotoPicker";
import type { LocalAppealImage } from "@/types/domain";

export { canReadPhotos } from "@/shared/hooks/usePhotoPicker";

export function useEvidencePicker() {
  const [images, update] = useState<readonly LocalAppealImage[]>([]);
  const picker = usePhotoPicker();
  async function pick(source: LocalAppealImage["source"]) {
    const added = await picker.pick(source, maxImages - images.length);
    if (!added) return;
    try { update(appendPhotos(images, added)); }
    catch { picker.setError("Ảnh trùng hoặc không hợp lệ. Vui lòng chọn lại."); }
  }
  return { ...picker, images, pick,
    remove: (index: number) => { update(old => removePhoto(old, index)); picker.setError(""); },
  };
}
