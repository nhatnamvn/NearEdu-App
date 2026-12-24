import { makeStyles, useColors } from "@/shared/theme/ThemeProvider";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, useFocusEffect } from "expo-router";
import { Image, Keyboard, Pressable, TextInput, type ScrollView, type StyleProp, type ViewStyle, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { useServices } from "../providers/AuthProvider";
import { createContext, useState, useCallback, useRef, type ComponentRef, type PropsWithChildren, type ReactNode } from "react";
import { Button, Card, Divider, IconButton, KeyboardContainer, ScreenContainer, useToast } from "@/shared/components";
import { radius, shadows, spacing, typography } from "@/shared/theme";

export function AuthLogo({ size }: { size: "login" | "splash" }) {
  const styles = useAuthStyles();
  return <View style={size === "splash" ? styles.bigLogo : styles.logo}>
    <Image resizeMode="contain" source={require("../../../../assets/auth/nearedu.png")} style={size === "splash" ? styles.bigMark : styles.mark} />
  </View>;
}

export function AuthLink({ children, onPress, disabled, style }: PropsWithChildren<{
  onPress: () => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}>) {
  const styles = useAuthStyles();
  return <Pressable style={style} hitSlop={style ? undefined : spacing.sm} accessibilityRole="link" disabled={disabled} onPress={onPress}>
    <Text style={styles.link}>{children}</Text>
  </Pressable>;
}

export function InlineError({ message }: { message?: string }) {
  const styles = useAuthStyles();
  return message ? <Text accessibilityRole="alert" style={styles.error}>{message}</Text> : null;
}

export function backToLogin() {
  if (router.canDismiss()) router.dismissAll();
  else router.replace("/login");
}

export const RevealField = createContext<() => void>(() => {});

type LayoutProps = PropsWithChildren<{
  title: string;
  subtitle: ReactNode;
  login?: boolean;
  footer?: ReactNode;
  busy?: boolean;
  otp?: boolean;
  revealActions?: boolean;
  onBack?: () => void;
}>;

export function AuthLayout({ title, subtitle, login, footer, children, busy, otp, revealActions, onBack }: LayoutProps) {
  const styles = useAuthStyles();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const narrow = useWindowDimensions().width < 370;
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const focused = useRef(false);
  const reveal = useCallback(() => {
    if (!Keyboard.isVisible() || !focused.current) return;
    const field = TextInput.State.currentlyFocusedInput();
    if (!field) return;
    if (revealActions) {
      scroll.current?.scrollToEnd({ animated: true });
      return;
    }
    // Reserve room below the focused login field for the options and submit button.
    const available = (Keyboard.metrics()?.screenY ?? 0) - insets.top;
    const fieldSpace = 2 * spacing.xxl + spacing.mdPlus;
    const extra = login ? Math.min(4 * spacing.xl, Math.max(0, available - fieldSpace)) : 0;
    scroll.current?.scrollResponderScrollNativeHandleToKeyboard(field, insets.top + spacing.xxl + extra, true);
  }, [insets.top, login, revealActions]);
  useFocusEffect(useCallback(() => {
    focused.current = true;
    const show = Keyboard.addListener("keyboardDidShow", reveal);
    return () => { focused.current = false; show.remove(); };
  }, [reveal]));
  return <KeyboardContainer>
    <ScreenContainer scroll padding={0} contentContainerStyle={styles.scroll}
      scrollViewProps={{ ref: scroll, onLayout: login || revealActions ? reveal : undefined,
        keyboardDismissMode: "on-drag", showsVerticalScrollIndicator: false }}>
      <View style={[styles.page, narrow && styles.narrow, { paddingTop: Math.max(spacing.sm, spacing.xxl - insets.top),
        paddingBottom: Math.max(spacing.md, spacing.xl - insets.bottom) }]}>
        <View style={[styles.header,login && styles.loginHeader]}>
          {login ? (
            <View style={styles.brandRow}>
              <AuthLogo size="login" />
              <Text style={styles.brand}>Near<Text style={styles.brandAccent}>Edu</Text></Text>
            </View>
          ) :
            <IconButton accessibilityLabel="Quay lại" disabled={busy} hitSlop={6} style={styles.back}
              onPress={onBack ?? backToLogin} icon={<Ionicons name="arrow-back" size={20} color={colors.text} />} />}
          <View style={styles.titles}>
            <Text accessibilityRole="header" style={styles.title}>{title}</Text>
            <Text style={styles.body}>{subtitle}</Text>
          </View>
        </View>
        <Card style={[styles.card, login && styles.loginCard, narrow && styles.compactCard, otp && styles.otp]}>
          <RevealField.Provider value={reveal}>{children}</RevealField.Provider>
        </Card>
        {footer && <View style={styles.footer}>{footer}</View>}
      </View>
    </ScreenContainer>
  </KeyboardContainer>;
}

export function GoogleAuthButton({ disabled }: { disabled: boolean }) {
  const authStyles = useAuthStyles();
  const colors = useColors();
  const { showToast } = useToast();
  const [open, setOpen] = useState(false);
  const services = useServices();
  const provider = __DEV__ ? services.developmentGoogle : undefined;
  const Flow = __DEV__ && open && provider ? (require("./GoogleFlow") as typeof import("./GoogleFlow")).GoogleFlow : null;
  function openGoogle() {
    if (!provider) return showToast({ type: "info", title: "Đăng nhập bằng Google chưa được hỗ trợ." });
    Keyboard.dismiss();
    setOpen(true);
  }
  return <>
    <View style={authStyles.row}>
      <Divider style={authStyles.rule} /><Text style={authStyles.or}>Hoặc</Text><Divider style={authStyles.rule} />
    </View>
    <Button variant="outline" title="Tiếp tục với Google" style={authStyles.google}
      labelStyle={[authStyles.label,{ color: colors.text }]} disabled={disabled}
      leadingIcon={<Image source={require("../../../../assets/auth/google.png")} style={authStyles.googleIcon} />}
      onPress={openGoogle} />
    {Flow && provider && <Flow provider={provider} close={() => setOpen(false)} />}
  </>;
}

export function Submit({ title, loading, disabled, onPress }: { title: string; loading: boolean; disabled?: boolean; onPress: () => void }) {
  const styles = useAuthStyles();
  return <Button title={title} size="lg" onPress={onPress} disabled={disabled} loading={loading} labelStyle={styles.label} style={styles.submit} />;
}

export const useAuthStyles = makeStyles(colors => StyleSheet.create({
  scroll: { alignItems: "center" },
  page: { width: "100%", maxWidth: 500, flexGrow: 1, paddingHorizontal: spacing.lg, gap: spacing.lg },
  narrow: { paddingHorizontal: spacing.md },
  header: { gap: spacing.md, paddingTop: spacing.xs },
  loginHeader: { gap: spacing.lg, paddingTop: spacing.sm },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  brandRow: { flexDirection: "row", alignItems: "center", gap: spacing.smPlus },
  logo: { width: 56, height: 56, alignItems: "center", justifyContent: "center", backgroundColor: colors.surface,
    borderWidth: 1, borderColor: colors.border, borderRadius: radius.xl },
  bigLogo: { width: 96, height: 96, alignItems: "center", justifyContent: "center", backgroundColor: colors.surface,
    borderWidth: 1, borderColor: colors.border, borderRadius: radius.xxl, ...shadows.card },
  mark: { width: spacing.xlPlus + spacing.xs, height: spacing.xlPlus + spacing.xs },
  bigMark: { width: 56, height: 56 },
  brand: { color: colors.navy, fontSize: typography.fontSize.xl, lineHeight: typography.lineHeight.xl,
    fontWeight: typography.fontWeight.bold, letterSpacing: -0.3 },
  brandAccent: { color: colors.primary },
  titles: { gap: spacing.xs },
  title: { color: colors.text, fontFamily: typography.fontFamily.heading, fontWeight: "700", fontSize: 28, lineHeight: 34, letterSpacing: -0.3 },
  body: { fontSize: typography.fontSize.sm, color: colors.textSecondary, lineHeight: 21 },
  label: { fontSize: typography.fontSize.sm, lineHeight: 20, fontWeight: "600" },
  link: { color: colors.primary, fontSize: typography.fontSize.sm, lineHeight: 20, fontWeight: "600" },
  error: { color: colors.errorDark, fontSize: typography.fontSize.sm },
  back: { alignSelf: "flex-start", minHeight: 40, minWidth: 40, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  card: { padding: spacing.lg, ...shadows.card },
  loginCard: { shadowOpacity: 0.035, shadowRadius: 4, elevation: 1 },
  compactCard: { padding: spacing.md },
  otp: { gap: spacing.lg },
  footer: { marginTop: "auto", flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: spacing.xs, paddingTop: spacing.sm },
  rule: { flex: 1, height: 1, alignSelf: "center" },
  or: { color: colors.textSecondary, fontSize: 12, lineHeight: 16 },
  googleIcon: { height: 20, width: 20 },
  google: { minHeight: 52, paddingHorizontal: spacing.sm, borderColor: colors.border },
  submit: { minHeight: 52, paddingHorizontal: spacing.sm },
}));
