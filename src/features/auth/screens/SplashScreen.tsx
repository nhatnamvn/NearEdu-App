import { makeStyles, useColors } from "@/shared/theme/ThemeProvider";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { ScreenContainer, Button, StateView } from "@/shared/components";
import { spacing, typography } from "@/shared/theme";
import { AuthLogo, useAuthStyles } from "../components/AuthLayout";
import { useAuth } from "../providers/AuthProvider";

export default function SplashScreen() {
  const styles = useAuthStyles();
  const s = useStyles();
  const colors = useColors();
  const { startupError, retry } = useAuth();
  if (startupError) return <ScreenContainer>
    <StateView tone="error" variant="fullscreen" title="NearEdu" description={startupError}
      action={<Button title="Thử lại" onPress={retry} />} />
  </ScreenContainer>;
  return <ScreenContainer style={s.wash} contentContainerStyle={s.screen}>
    <View style={s.spacer} />
    <View style={s.center}>
      <AuthLogo size="splash" />
      <View style={styles.titles}>
        <Text style={s.brand}>NearEdu</Text>
        <Text style={[styles.body,s.subtitle]}>Tìm gia sư quanh bạn – Nhanh chóng &amp; Tin cậy</Text>
      </View>
    </View>
    <ActivityIndicator size="small" accessibilityLabel="Đang khởi tạo ứng dụng" color={colors.primary} />
  </ScreenContainer>;
}
const useStyles = makeStyles(colors => StyleSheet.create({
  wash: { experimental_backgroundImage: `linear-gradient(to bottom, ${colors.background} 60%, ${colors.skyWash} 100%)` },
  screen: { justifyContent: "space-between", paddingBottom: spacing.xxl },
  spacer: { height: spacing.xl },
  center: { gap: spacing.lg, alignItems: "center" },
  brand: { fontWeight: "700", fontSize: typography.fontSize.xxl, textAlign: "center", color: colors.text, letterSpacing: -0.4 },
  subtitle: { textAlign: "center", maxWidth: 320 },
}));
