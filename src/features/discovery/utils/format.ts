const money = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 0 });
const decimal = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 });

export const formatRadius = (meters: number) => decimal.format(meters / 1000) + " km";
export function formatDistance(meters?: number | null) {
  if (typeof meters !== "number" || !Number.isFinite(meters) || meters < 0) return "";
  if (meters < 100) return "Dưới 100 m";
  return "Cách " + (meters < 1000 ? money.format(Math.min(999, Math.round(meters))) + " m" : formatRadius(meters));
}
export const formatVnd = (price: number) => money.format(price) + "đ";
export const formatHourlyRate = (price: number) => formatVnd(price) + "/giờ";
export const formatMarker = (price: number) => price % 1000 === 0
  ? money.format(price / 1000) + "k/h" : money.format(price) + "đ/h";
export const formatRating = (stars: number) => stars.toFixed(1).replace(".", ",");
