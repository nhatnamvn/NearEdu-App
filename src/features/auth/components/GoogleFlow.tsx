import { makeStyles, useColors } from "@/shared/theme/ThemeProvider";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { Avatar, IconButton, Loading } from "@/shared/components";
import { radius, spacing } from "@/shared/theme";
import type { DevelopmentGoogleProvider } from "@/services/createServices";
import { useGoogleFlow } from "../hooks/useGoogleFlow";
import { VerificationForm } from "../screens/VerifyOtpScreen";
import { AuthLayout, AuthLink, AuthLogo, InlineError, useAuthStyles, Submit } from "./AuthLayout";
import { Field, PasswordField } from "./AuthFields";
import { RoleSelector } from "./RoleSelector";

export function GoogleFlow({ provider, close }: { provider: DevelopmentGoogleProvider; close: () => void }) {
  const styles = useAuthStyles();
  const s = useStyles();
  const colors = useColors();
  const f = useGoogleFlow(provider, close);
  const { step, busy, back } = f;
  function content() {
    if (!step) return <SafeAreaView style={s.shade}>
      <View style={s.sheet}>
        <View style={styles.row}>
          <View style={s.info}>
            <Text style={[styles.title,s.heading]} accessibilityRole="header">Chọn tài khoản</Text>
            <Text style={styles.body}>Google · Dữ liệu mô phỏng</Text>
          </View>
          <IconButton accessibilityLabel="Hủy" disabled={f.committing} onPress={f.cancel}
            icon={<Ionicons name="close" size={24} color={colors.text} />} />
        </View>
        {busy && <Loading label="Đang xác thực…" />}
        <InlineError message={f.errors.form} />
        <ScrollView keyboardShouldPersistTaps="handled">
          {provider.choices.map(a => <Pressable key={a.id} disabled={busy} accessibilityRole="button"
            accessibilityLabel={a.fullName + ", " + a.scenario} onPress={() => f.choose(a.id)}
            style={({ pressed }) => [styles.row,s.choice,pressed && s.pressed]}>
            <Avatar name={a.fullName} uri={a.avatarUrl} size={42} light />
            <View style={s.info}>
              <Text style={[styles.label,s.name]}>{a.fullName}</Text>
              <Text style={styles.body}>{a.email}</Text>
              <Text style={s.hint}>{a.scenario}</Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} />
          </Pressable>)}
        </ScrollView>
      </View>
    </SafeAreaView>;
    if (step.stage === "otp") return <VerificationForm simulation f={f} maskedPhone={step.maskedPhone} back={back} />;
    if (step.stage === "role") return <AuthLayout busy={busy} onBack={back}
      title="Bạn muốn sử dụng NearEdu như thế nào?" subtitle="Bạn có thể chuyển đổi vai trò sau trong Hồ sơ.">
      <RoleSelector onboarding disabled={busy} mode={f.mode} select={f.select} />
      <InlineError message={f.errors.form} />
      <Submit title="Hoàn tất đăng ký" loading={busy} onPress={f.submit} />
    </AuthLayout>;
    const linking = step.stage === "link";
    const person = step.identity;
    return <AuthLayout revealActions busy={busy} onBack={back}
      title={!linking ? "Hoàn tất thông tin" : f.verifying ? "Xác minh tài khoản" : "Tài khoản đã tồn tại"}
      subtitle={!linking ? "Bổ sung số điện thoại để hoàn tất đăng ký NearEdu." : f.verifying ?
        "Nhập mật khẩu NearEdu hiện tại để xác nhận liên kết với Google." :
        "Email này đã được sử dụng để đăng ký NearEdu. Vui lòng xác minh tài khoản hiện tại để liên kết với Google."}>
      <View style={s.brand}><AuthLogo size="login" /></View>
      <View style={[styles.row,s.identity]}>
        <Avatar name={person.fullName} uri={person.avatarUrl} size={44} light />
        <View style={s.info}>
          <Text style={[styles.label,s.name]}>{person.fullName}</Text>
          <Text style={styles.body} selectable>{person.email}</Text>
        </View>
      </View>
      {!linking ? <Field {...f.bind("phone")} label="Số điện thoại" placeholder="Nhập số điện thoại"
        autoComplete="tel" keyboardType="phone-pad" returnKeyType="done" onSubmitEditing={f.submit}
        value={f.phone} onChangeText={f.setPhone} /> : f.verifying && <>
        <PasswordField {...f.bind("password")} label="Mật khẩu NearEdu" autoComplete="off"
          value={f.password} onChangeText={f.setPassword} />
        <AuthLink disabled={busy} onPress={f.recover}>Quên mật khẩu?</AuthLink>
      </>}
      <InlineError message={f.errors.form} />
      <Submit title={!linking ? "Tiếp tục" : f.verifying ? "Xác nhận liên kết" : "Xác minh tài khoản"}
        loading={busy} onPress={linking && !f.verifying ? f.verify : f.submit} />
      <AuthLink disabled={busy} onPress={f.another}>Sử dụng tài khoản Google khác</AuthLink>
      {linking && <AuthLink disabled={busy} onPress={f.cancel}>Hủy</AuthLink>}
    </AuthLayout>;
  }
  return <Modal visible transparent animationType="fade" onRequestClose={back}>
    <SafeAreaProvider style={step ? s.page : undefined}>{content()}</SafeAreaProvider>
  </Modal>;
}

const useStyles = makeStyles(colors => StyleSheet.create({
  page: { backgroundColor: colors.background },
  shade: { flex: 1, backgroundColor: colors.overlay, justifyContent: "flex-end" },
  sheet: { maxHeight: "90%", backgroundColor: colors.surface, borderTopLeftRadius: radius.xxl,
    borderTopRightRadius: radius.xxl, padding: spacing.lg, gap: spacing.sm },
  heading: { fontSize: 23, lineHeight: 30 },
  info: { flex: 1 },
  choice: { paddingVertical: spacing.md, borderBottomWidth: 1, borderColor: colors.border },
  pressed: { backgroundColor: colors.skyWash },
  name: { color: colors.text },
  hint: { color: colors.primary, fontSize: 12, marginTop: spacing.xs },
  brand: { alignItems: "center" },
  identity: { backgroundColor: colors.background, padding: spacing.md, borderRadius: radius.lg },
}));
