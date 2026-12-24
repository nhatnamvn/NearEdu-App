import { router } from "expo-router";
import { StyleSheet, Text, View } from "react-native";
import { Checkbox } from "@/shared/components";
import { spacing } from "@/shared/theme";
import { AuthLayout, AuthLink, GoogleAuthButton, InlineError, useAuthStyles, Submit } from "../components/AuthLayout";
import { Field, PasswordField } from "../components/AuthFields";
import { useLogin } from "../hooks/useLogin";

export default function LoginScreen() {
  const styles = useAuthStyles();
  const f = useLogin();
  return <AuthLayout login busy={f.busy} title="Chào mừng trở lại" subtitle="Đăng nhập để kết nối gia sư quanh bạn"
    footer={<><Text style={styles.body}>Chưa có tài khoản?</Text>
      <AuthLink disabled={f.busy} onPress={() => { f.setPassword(""); router.push("/register"); }}>Đăng ký ngay</AuthLink></>}>
    <Field {...f.bind("email")} login label="Email" keyboardType="email-address" autoComplete="email"
      placeholder="Nhập email của bạn" value={f.email} onChangeText={f.setEmail}
      returnKeyType="next" onSubmitEditing={() => f.focus("password")} />
    <PasswordField {...f.bind("password")} login value={f.password} onChangeText={f.setPassword}
      returnKeyType="done" onSubmitEditing={f.submit} />
    <View style={loginStyles.options}>
      <Checkbox compact label="Ghi nhớ email" checked={f.rememberEmail}
        disabled={f.busy} onValueChange={f.toggleRememberEmail} />
      <AuthLink style={loginStyles.forgot} disabled={f.busy} onPress={() => { f.setPassword(""); router.push("/forgot-password"); }}>Quên mật khẩu?</AuthLink>
    </View>
    <InlineError message={f.errors.form} />
    <Submit title="Đăng nhập" onPress={f.submit} loading={f.busy} />
    <GoogleAuthButton disabled={f.busy} />
  </AuthLayout>;
}

const loginStyles = StyleSheet.create({
  options: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    columnGap: spacing.smPlus,
    marginVertical: -spacing.md + spacing.xs / 2,
  },
  forgot: { minHeight: spacing.xxl, justifyContent: "center", marginLeft: "auto" },
});
