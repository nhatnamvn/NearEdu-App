import { earthRadius, distanceMeters } from "../../services/geography";
import type { Coordinates, LocationSelection, MeetingLocation, PublicLocation } from "@/types/domain";
import { id } from "../utils/mockIds";

// Simulated pins, NOT navigation or attendance coordinates. Approximate anchors checked
// against © OpenStreetMap contributors via Mapcarta: W1419075735, W1419351449,
// N2645632780, W484668723, N9593572488, W483887005, N11586280334.
const places: [string, number, number][] = [
  ["Ký túc xá Khu A ĐHQG", 10.8785, 106.8079],
  ["Ký túc xá Khu B ĐHQG", 10.8837, 106.7811],
  ["Đại học Công nghệ Thông tin", 10.8707, 106.803],
  ["Đại học Bách khoa cơ sở Dĩ An", 10.8797, 106.8061],
  ["Đại học Khoa học Tự nhiên cơ sở Dĩ An", 10.8759, 106.7978],
  ["Đại học Quốc tế", 10.8775, 106.802],
  ["Đại học Kinh tế - Luật", 10.8701, 106.7786],
  ["Thư viện Trung tâm ĐHQG", 10.8723, 106.7955],
  ["Nhà Văn hóa Sinh viên", 10.8746, 106.8003],
  ["Khu vực Hồ Đá", 10.8815, 106.7988],
  ["Khu vực Linh Trung", 10.868, 106.787],
  ["Khu vực Suối Tiên", 10.8796, 106.8141],
  // Additional simulated public areas. Keep the original demo and meeting anchors in place.
  ["Khu vực Linh Xuân", 10.8912, 106.7572],
  ["Khu vực Đông Hòa", 10.8964, 106.7895],
  ["Khu vực Bình Thọ", 10.8515, 106.7672],
  ["Khu vực Dĩ An", 10.8963, 106.7718],
  ["Khu vực Hiệp Bình Chánh", 10.8421, 106.7262],
  ["Khu vực Tăng Nhơn Phú", 10.8414, 106.8006],
  ["Khu vực Phước Long", 10.8181, 106.7827],
  ["Khu vực Sóng Thần", 10.9052, 106.7291],
  ["Khu vực gần KTX Khu B", 10.8854, 106.7852],
  ["Khu vực Bình Thạnh", 10.8076, 106.7113],
  ["Khu vực Long Bình", 10.8863, 106.8239],
];

export function distanceM(a: Coordinates, b: Coordinates) {
  return Math.round(distanceMeters(a,b) * 1_000_000) / 1_000_000;
}

export function north(point: Coordinates, meters: number): Coordinates {
  return { ...point, latitude: point.latitude + meters * 180 / (Math.PI * earthRadius) };
}

export function makeLocations() {
  const locations = places.map(([label, latitude, longitude], i) => ({
    areaId: id("area", i + 1), label, approximatePoint: { latitude, longitude },
  })) satisfies PublicLocation[];
  const currentLocation: LocationSelection = {
    source: "gps", point: north(locations[2].approximatePoint, 85), label: "Làng Đại học Thủ Đức",
  };
  const meetingPlaces: MeetingLocation[] = locations.slice(0, 9).map(site => ({
    label: site.label, point: north(site.approximatePoint, 25), directionsNote: "Gặp tại bảng hướng dẫn ở lối vào chính.",
  }));
  return { locations, currentLocation, meetingPlaces };
}
