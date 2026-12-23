import { Linking } from "react-native";
import type { Coordinates } from "@/types/domain";

export function openMaps(point: Coordinates) {
  const target = encodeURIComponent(point.latitude + "," + point.longitude);
  return Linking.openURL("https://www.google.com/maps/search/?api=1&query=" + target);
}
