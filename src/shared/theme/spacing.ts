export const spacing = {
  xs: 4,
  sm: 8,
  smPlus: 12,
  md: 16,
  mdPlus: 20,
  lg: 24,
  xl: 32,
  xlPlus: 40,
  xxl: 48,
} as const;

export const layoutSpacing = {
  screen: spacing.lg,
  card: spacing.md,
} as const;
