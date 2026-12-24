import { useDeviceTheme } from "@/shared/theme/ThemeProvider";
import { Colors } from '@/constants/theme';

export function useTheme() {
  return Colors[useDeviceTheme().resolved];
}
