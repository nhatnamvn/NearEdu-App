import { Text } from "react-native";
import { AuthLayout, AuthLink, backToLogin, GoogleAuthButton, InlineError, useAuthStyles, Submit } from "../components/AuthLayout";
import { Field, PasswordField } from "../components/AuthFields";
import { RoleSelector } from "../components/RoleSelector";
import { useRegister } from "../hooks/useRegister";

export default function RegisterScreen() {
  const styles = useAuthStyles();
  const f = useRegister();
  return <AuthLayout busy={f.busy} title="Tạo tài khoản mới" subtitle="Chỉ 1 tài khoản để học hoặc nhận dạy kèm"
    footer={<><Text style={styles.body}>Đã có tài khoản?</Text>
      <AuthLink disabled={f.busy} onPress={backToLogin}>Đăng nhập</AuthLink></>}>
    <Field {...f.bind("fullName")} label="Họ và tên" placeholder="Nhập họ và tên" autoCapitalize="words"
      autoComplete="name" returnKeyType="next" onSubmitEditing={() => f.focus("email")} />
    <Field {...f.bind("email")} label="Email" placeholder="Nhập email của bạn" keyboardType="email-address"
      autoComplete="email" returnKeyType="next" onSubmitEditing={() => f.focus("phone")} />
    <Field {...f.bind("phone")} label="Số điện thoại" placeholder="Nhập số điện thoại" keyboardType="phone-pad"
      autoComplete="tel" returnKeyType="next" onSubmitEditing={() => f.focus("password")} />
    <PasswordField {...f.bind("password")} plain returnKeyType="next" onSubmitEditing={() => f.focus("confirm")} />
    <PasswordField {...f.bind("confirm")} plain label="Xác nhận mật khẩu" returnKeyType="done" onSubmitEditing={f.submit} />
    <RoleSelector mode={f.mode} select={f.select} disabled={f.busy} />
    <InlineError message={f.errors.form} />
    <Submit title="Đăng ký" loading={f.busy} onPress={f.submit} />
    <GoogleAuthButton disabled={f.busy} />
  </AuthLayout>;
}
