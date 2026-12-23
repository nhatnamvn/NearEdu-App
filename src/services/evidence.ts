import type { EvidenceList, LocalAppealImage } from "../types/domain";

export const maxImages = 5;

export function isLocalPhoto(image: LocalAppealImage) {
  return !!image && (image.source === "camera" || image.source === "library") &&
    typeof image.localUri === "string" && /^(file|content):\/\/\S+$/.test(image.localUri) &&
    !/\.(pdf|txt|mov|mp4|avi|zip)(?:[?#]|$)/i.test(image.localUri);
}

export function isEvidenceList<T>(images: readonly T[]): images is EvidenceList<T> {
  return images.length <= maxImages;
}

export function appendPhotos(current: readonly LocalAppealImage[], added: readonly LocalAppealImage[]) {
  const photos = [...current, ...added];
  if (!isEvidenceList(photos)) throw Error("Chỉ được chọn tối đa 5 ảnh.");
  if (!photos.every(isLocalPhoto)) throw Error("Ảnh không hợp lệ. Vui lòng chọn lại.");
  if (new Set(photos.map(p => p.localUri)).size !== photos.length) throw Error("Ảnh này đã được chọn.");
  return photos;
}

export function removePhoto(images: readonly LocalAppealImage[], index: number) {
  return images.filter((_, i) => i !== index);
}
