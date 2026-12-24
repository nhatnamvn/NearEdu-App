// The static light palette also supplies the fixed Leaflet document.
export const colors = {
  primary: "#2563EB", primaryDark: "#1D4ED8", navy: "#1E3A8A", secondary: "#1E3A8A",
  primaryAction: "#2563EB", secondaryAction: "#1E3A8A", dangerAction: "#B91C1C",
  aiAction: "#4F46E5", pressed: "#1D4ED8", onAction: "#FFFFFF",
  skyWash: "#EAF1FF", primaryLight: "#EAF1FF", selected: "#EAF1FF",
  background: "#F8FAFC", surface: "#FFFFFF", elevated: "#FFFFFF", card: "#FFFFFF", input: "#FFFFFF",
  text: "#0F172A", textSecondary: "#526379", textDisabled: "#506077",
  border: "#E2E8F0", divider: "#E2E8F0", borderFocus: "#2563EB", control: "#718096",
  successAction: "#047857", success: "#047857", successLight: "#D1FAE5", successDark: "#046044",
  warning: "#996000", warningLight: "#FFF4DF", warningDark: "#92400E", warningMuted: "#805315",
  error: "#C52525", errorLight: "#FCEFED", errorDark: "#B91C1C", errorMuted: "#A54A42",
  information: "#1D4ED8", aiAccent: "#4F46E5", aiLight: "#EEF2FF",
  switchOff: "#526379", switchDisabled: "#718096",
  disabled: "#E2E8F0", skeleton: "#E2E8F0", overlay: "rgba(15, 23, 42, 0.45)",
  shadow: "#0F172A", icon: "#526379", link: "#2058D6", placeholder: "#59697E",
  white: "#FFFFFF", black: "#000000", transparent: "transparent",
} as const;

export type Palette = { readonly [K in keyof typeof colors]: string };

export const darkColors: Palette = {
  primary: "#91BBFF", primaryDark: "#AACBFF", navy: "#BDD4FF", secondary: "#BDD4FF",
  primaryAction: "#2563EB", secondaryAction: "#234894", dangerAction: "#B91C1C",
  aiAction: "#4F46E5", pressed: "#1D4ED8", onAction: "#FFFFFF",
  skyWash: "#1C3456", primaryLight: "#1C3456", selected: "#1C3456",
  background: "#0B1220", surface: "#141F33", elevated: "#1B2940", card: "#162339", input: "#101B2E",
  text: "#F1F5F9", textSecondary: "#B6C6DC", textDisabled: "#ABBCD3",
  border: "#384C67", divider: "#324460", borderFocus: "#91BBFF", control: "#8A9DB9",
  successAction: "#047857", success: "#5DE5B1", successLight: "#103B35", successDark: "#8EF1C7",
  warning: "#FFC468", warningLight: "#42321E", warningDark: "#FFDA93", warningMuted: "#F7C979",
  error: "#FF9999", errorLight: "#462532", errorDark: "#FFB3B3", errorMuted: "#FFAFA7",
  information: "#A6CCFF", aiAccent: "#BBB6FF", aiLight: "#302E56",
  switchOff: "#64748B", switchDisabled: "#718096",
  disabled: "#293950", skeleton: "#334762", overlay: "rgba(2, 6, 16, 0.72)",
  shadow: "#0F172A", icon: "#B6C6DC", link: "#91BBFF", placeholder: "#A9BAD1",
  white: "#FFFFFF", black: "#000000", transparent: "transparent",
};
