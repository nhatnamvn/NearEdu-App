import { makeStyles } from "@/shared/theme/ThemeProvider";
import { StyleSheet, Text, View } from "react-native";
import { Button } from "@/shared/components";
import { spacing } from "@/shared/theme";
import { AuthLayout, backToLogin, InlineError, useAuthStyles, Submit } from "../components/AuthLayout";
import { Field, PasswordField } from "../components/AuthFields";
import { OtpInput } from "../components/OtpInput";
import { useForgotPassword } from "../hooks/useForgotPassword";

export default function ForgotPasswordScreen() {
  const styles = useAuthStyles();
  const s = useStyles();
  const f = useForgotPassword(backToLogin);
  return <AuthLayout busy={f.busy} title="Khôi phục mật khẩu"
    subtitle="Nhập số điện thoại đã đăng ký — mã OTP 6 số sẽ được gửi tới email liên kết của tài khoản">
    <View style={styles.titles}>
      <Text style={[styles.label,s.title]}>Số điện thoại đã đăng ký</Text>
      <View style={styles.row}>
        <Field {...f.bind("phone")} accessibilityLabel="Số điện thoại đã đăng ký" error={undefined}
          value={f.phone} onChangeText={f.editPhone} containerStyle={s.phone} keyboardType="phone-pad"
          autoComplete="tel" placeholder="0912 345 678" returnKeyType="send" onSubmitEditing={f.send} />
        <Button accessibilityLabel={f.sending ? "Đang gửi mã" : undefined}
          title={f.sending ? "" : f.time.seconds ? f.time.countdown : f.challenge ? "Gửi lại" : "Gửi mã"}
          style={s.send} labelStyle={styles.label} disabled={!!f.time.seconds || (f.busy && !f.sending)}
          loading={f.sending} onPress={f.send} />
      </View>
      <InlineError message={f.errors.phone} />
    </View>
    <OtpInput {...f.bind("otp")} value={f.otp} onChangeText={f.setOtp} disabled={f.busy || f.verified}
      error={f.time.expired ? "Mã đã hết hạn. Vui lòng gửi lại." : f.errors.otp}
      returnKeyType="next" onSubmitEditing={() => f.focus("password")} />
    <PasswordField {...f.bind("password")} label="Mật khẩu mới" value={f.password}
      onChangeText={f.setPassword} returnKeyType="next" onSubmitEditing={() => f.focus("confirm")} />
    <PasswordField {...f.bind("confirm")} label="Xác nhận mật khẩu mới" value={f.confirm}
      onChangeText={f.setConfirm} returnKeyType="done" onSubmitEditing={f.submit} />
    <InlineError message={f.errors.form} />
    <Submit title="Xác nhận đổi mật khẩu" onPress={f.submit} disabled={f.sending} loading={f.busy && !f.sending} />
  </AuthLayout>;
}
const useStyles = makeStyles(colors => StyleSheet.create({
  phone: { flex: 1, minWidth: 0 },
  title: { color: colors.text },
  send: { minWidth: 84, paddingHorizontal: spacing.xs },
}));
