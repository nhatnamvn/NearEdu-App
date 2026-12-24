import { NotificationRuntime } from "@/features/notifications/Runtime";
import { DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { StyleSheet, View } from 'react-native';

import { RecommendationProvider } from "@/features/discovery/providers/RecommendationProvider";
import { AuthProvider, useAuth } from "@/features/auth/providers/AuthProvider";
import { destination } from "@/features/auth/utils/destination";
import { ToastProvider } from '@/shared/components/common/Toast';
import { ActiveModeProvider, useActiveMode } from '@/shared/providers/ActiveModeProvider';
import { darkColors } from "@/shared/theme";
import { DeviceThemeProvider, useDeviceTheme, makeStyles } from "@/shared/theme/ThemeProvider";

void SplashScreen.preventAutoHideAsync().catch(console.warn);

const useNavigationTheme = makeStyles(colors => ({
  ...DefaultTheme,
  dark: colors === darkColors,
  colors: {
    ...DefaultTheme.colors,
    background: colors.background,
    card: colors.surface,
    primary: colors.primary,
    text: colors.text,
    border: colors.border,
    notification: colors.error,
  },
}));

function RootNavigation() {
  const { resolved } = useDeviceTheme();
  const { mode } = useActiveMode();
  const { status, tutorActive } = useAuth();
  const target = destination(status, mode, tutorActive);
  return (
    <RecommendationProvider active={target === "learner"}>
      {status !== "booting" && <NotificationRuntime ready={target==="learner" || target==="tutor"} />}
      <StatusBar style={resolved === "dark" || mode === "tutor" ? "light" : "dark"} />
      <Stack screenOptions={{ headerShown: false, animation: "none" }}>
        <Stack.Protected guard={target === "index"} redirectTo={target}>
          <Stack.Screen name="index" />
        </Stack.Protected>
        <Stack.Protected guard={target === "(auth)"} redirectTo={target}>
          <Stack.Screen name="(auth)" />
        </Stack.Protected>
        <Stack.Protected guard={target === "learner"} redirectTo={target}>
          <Stack.Screen name="learner" />
          <Stack.Screen name="ai-matches" />
          <Stack.Screen name="tutors/[tutorId]" />
          <Stack.Screen name="sessions/[sessionId]" />
          <Stack.Screen name="sessions/[sessionId]/appeal" options={{ gestureEnabled: false }} />
          <Stack.Screen name="sessions/[sessionId]/complete" options={{ gestureEnabled: false }} />
          <Stack.Screen name="booking/[tutorId]" options={{ gestureEnabled: false }} />
        </Stack.Protected>
        <Stack.Protected guard={target === "learner" || target === "tutor"} redirectTo={target}>
          <Stack.Screen name="settings" />
          <Stack.Screen name="notifications" />
          <Stack.Screen name="chat" />
          <Stack.Screen name="account-security" options={{ gestureEnabled: false }} />
        </Stack.Protected>
        <Stack.Protected guard={target === "tutor"} redirectTo={target}>
          <Stack.Screen name="tutor" />
          <Stack.Screen name="tutor-sessions/[sessionId]" />
          <Stack.Screen name="tutor-sessions/[sessionId]/appeal" options={{ gestureEnabled: false }} />
          <Stack.Screen name="tutor-sessions/[sessionId]/complete" options={{ gestureEnabled: false }} />
        </Stack.Protected>
        <Stack.Protected guard={target === "tutor-setup" || target === "tutor"} redirectTo={target}>
          <Stack.Screen name="tutor-setup" options={{ gestureEnabled: false }} />
        </Stack.Protected>
        <Stack.Protected guard={__DEV__ && (target === "learner" || target === "tutor")} redirectTo={target}>
          <Stack.Screen name="preview" />
        </Stack.Protected>
      </Stack>
    </RecommendationProvider>
  );
}

export default function RootLayout() {
  return <DeviceThemeProvider><Application /></DeviceThemeProvider>;
}

function Application() {
  const navigationTheme = useNavigationTheme();
  const styles = useStyles();
  return (
    <ThemeProvider value={navigationTheme}>
      <View style={styles.root} onLayout={() => SplashScreen.hide()}>
        <ActiveModeProvider>
          <ToastProvider>
            <AuthProvider>
              <RootNavigation />
            </AuthProvider>
          </ToastProvider>
        </ActiveModeProvider>
      </View>
    </ThemeProvider>
  );
}

const useStyles = makeStyles(colors => StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
}));
