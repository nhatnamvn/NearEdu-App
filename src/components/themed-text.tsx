import { Platform, StyleSheet, Text, type TextProps } from 'react-native';

import { Fonts, ThemeColor, typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type ThemedTextProps = TextProps & {
  type?: 'default' | 'title' | 'small' | 'smallBold' | 'subtitle' | 'link' | 'linkPrimary' | 'code';
  themeColor?: ThemeColor;
};

export function ThemedText({ style, type = 'default', themeColor, ...rest }: ThemedTextProps) {
  const theme = useTheme();

  return <Text style={[{ color: theme[themeColor ?? (type === 'linkPrimary' ? 'link' : 'text')] }, styles[type], style]} {...rest} />;
}

const styles = StyleSheet.create({
  small: {
    fontSize: typography.fontSize.sm,
    lineHeight: 20,
    fontWeight: 500,
  },
  smallBold: {
    fontSize: typography.fontSize.sm,
    lineHeight: 20,
    fontWeight: 700,
  },
  default: {
    fontSize: typography.fontSize.md,
    lineHeight: 24,
    fontWeight: 500,
  },
  title: {
    fontFamily: typography.fontFamily.heading,
    fontSize: typography.fontSize.xxl,
    fontWeight: 600,
    lineHeight: typography.lineHeight.xl + 8,
  },
  subtitle: {
    fontFamily: typography.fontFamily.heading,
    fontSize: typography.fontSize.xl,
    lineHeight: typography.lineHeight.xl,
    fontWeight: 600,
  },
  link: {
    lineHeight: 30,
    fontSize: typography.fontSize.sm,
  },
  linkPrimary: {
    lineHeight: 30,
    fontSize: typography.fontSize.sm,
  },
  code: {
    fontFamily: Fonts.mono,
    fontWeight: Platform.select({ android: 700 }) ?? 500,
    fontSize: typography.fontSize.xs,
  },
});
