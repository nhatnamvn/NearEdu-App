import { makeStyles, useColors } from "@/shared/theme/ThemeProvider";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Redirect, router } from "expo-router";
import { StyleSheet, Text, View } from "react-native";
import { radius, spacing } from "@/shared/theme";
import { AuthLayout, AuthLink, InlineError, useAuthStyles, Submit } from "../components/AuthLayout";
import { OtpInput } from "../components/OtpInput";
import { useVerifyOtp } from "../hooks/useVerifyOtp";

export default function VerifyOtpScreen() {
  const f = useVerifyOtp();
  if (!f.registration) return <Redirect href="/login" />;
  return <VerificationForm f={f} maskedPhone={f.registration.maskedPhone} back={() => router.back()} />;
}

type VerificationFields = Pick<ReturnType<typeof useVerifyOtp>,
  "busy" | "bind" | "otp" | "setOtp" | "time" | "errors" | "submit" | "resend">;

export function VerificationForm({ f, maskedPhone, back, simulation = false }: {
  f: VerificationFields; maskedPhone: string; back: () => void; simulation?: boolean;
}) {
  const styles = useAuthStyles();
  const s = useStyles();
  const colors = useColors();
  return <AuthLayout otp revealActions={simulation} busy={f.busy} title="Xác thực tài khoản" onBack={back}
    subtitle={<>{simulation ? "Nhập mã 6 số mô phỏng cho tài khoản " : "Mã OTP 6 số đã được gửi tới email đăng ký (liên kết với số "}<Text style={s.phone}>{maskedPhone}</Text>{simulation ? "" : "). Vui lòng kiểm tra hộp thư đến hoặc mục Thư rác."}</>}>
    <View style={s.shield}><Ionicons name="shield-checkmark" size={28} color={colors.primary} /></View>
    <OtpInput boxed {...f.bind("otp")} value={f.otp} onChangeText={f.setOtp} returnKeyType="done"
      error={f.time.expired ? "Mã đã hết hạn. Vui lòng gửi lại mã." : f.errors.otp} onSubmitEditing={f.submit} />
    <View style={s.row}>
      <Text style={styles.body}>Chưa nhận được mã?</Text>
      <AuthLink disabled={f.busy || f.time.seconds > 0} onPress={f.resend}>
        {f.time.seconds ? "Gửi lại sau " + f.time.countdown : "Gửi lại mã"}
      </AuthLink>
    </View>
    <InlineError message={f.errors.form} />
    {simulation && <AuthLink disabled={f.busy} onPress={back}>Đổi số điện thoại</AuthLink>}
    <Submit title={simulation ? "Xác nhận" : "Xác nhận & Hoàn tất"} loading={f.busy} onPress={f.submit} />
  </AuthLayout>;
}
const useStyles = makeStyles(colors => StyleSheet.create({
  shield: { height: 64, width: 64, borderRadius: radius.full, backgroundColor: colors.skyWash,
    alignSelf: "center", alignItems: "center", justifyContent: "center" },
  row: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs, justifyContent: "center" },
  phone: { fontWeight: "600", color: colors.text },
}));
