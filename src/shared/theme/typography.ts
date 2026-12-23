import { Platform } from "react-native";

// Use system faces until the brand fonts are bundled and loaded.
export const typography = {
  fontFamily: {
    heading: undefined,
    body: undefined,
    numeric: Platform.select({ ios: "Menlo", default: "monospace" }),
  },
  fontSize: {
    xs: 12,
    sm: 14,
    md: 16,
    lg: 20,
    xl: 24,
    xxl: 32,
  },
  fontWeight: {
    regular: "400",
    medium: "500",
    semibold: "600",
    bold: "700",
  },
  lineHeight: {
    sm: 20,
    md: 24,
    lg: 28,
    xl: 32,
  },
  shortTextMaxWidth: 480,
} as const;
