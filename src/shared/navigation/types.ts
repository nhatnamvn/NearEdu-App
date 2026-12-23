import type Ionicons from "@expo/vector-icons/Ionicons";

export type ActiveMode = "learner" | "tutor";
export type TabName = "index" | "schedule" | "messages" | "profile";
type Icon = keyof typeof Ionicons.glyphMap;

export interface TabConfig {
  title: string;
  active: Icon;
  inactive: Icon;
  badge?: number;
}
