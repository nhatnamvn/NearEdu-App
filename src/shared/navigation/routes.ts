import type { Href } from "expo-router";
import type { ActiveMode } from "./types";

export const home = {
  learner: "./learner",
  tutor: "./tutor",
} as const satisfies Record<ActiveMode, Href>;
