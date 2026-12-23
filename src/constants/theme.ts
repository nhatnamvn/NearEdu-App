import { colors, darkColors, spacing, typography } from '@/shared/theme';

export * from '@/shared/theme';

// Compatibility for the original themed components.
export const Colors = {
  dark: {
    ...darkColors,
    backgroundElement: darkColors.surface,
    backgroundSelected: darkColors.skyWash,
  },
  light: {
    ...colors,
    backgroundElement: colors.surface,
    backgroundSelected: colors.skyWash,
  },
} as const;

export type ThemeColor = keyof typeof Colors.light;
export const Fonts = { mono: typography.fontFamily.numeric };
export const Spacing = { two: spacing.sm, three: spacing.md, four: spacing.lg };
