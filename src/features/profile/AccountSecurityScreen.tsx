import { makeStyles, useColors } from "@/shared/theme/ThemeProvider";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useFocusEffect } from "expo-router";
import { type ComponentRef, useCallback, useEffect, useRef, useState } from "react";
import { BackHandler, Keyboard, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { useForm } from "@/features/auth/hooks/useForm";
import { useServices } from "@/features/auth/providers/AuthProvider";
import { Avatar, BottomSheet, Button, Card, ConfirmDialog, ErrorState, Header, Input, Loading,
  PasswordInput, ScreenContainer, useToast } from "@/shared/components";
import { usePhotoPicker, canReadPhotos } from "@/shared/hooks/usePhotoPicker";
import { radius, spacing, typography } from "@/shared/theme";
import type { Account } from "@/types/domain";
import { changingPassword, dirty, draftFor, emptyPasswords, fieldErrors, saveDraft } from "./account";
import { profileError, useCurrentProfile } from "./useCurrentProfile";
import { useActiveMode } from "@/shared/providers/ActiveModeProvider";

function useAccountNavigation() {
  const { mode } = useActiveMode();
  const back = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace(mode === "tutor" ? "/tutor/profile" : "/learner/profile");
  }, [mode]);
  return { mode, back };
}

function LockedField({ label, value }: { label: string; value: string }) {
  const s = useStyles();
  const colors = useColors();
  return <View style={s.group}>
    <Text style={s.label}>{label}</Text>
    <View style={s.locked}>
      <Text selectable style={s.value}>{value}</Text>
      <Ionicons name="lock-closed-outline" size={17} color={colors.textSecondary} />
    </View>
  </View>;
}

const passwordFields = [
  ["currentPassword", "Mật khẩu hiện tại", "newPassword"],
  ["newPassword", "Mật khẩu mới", "confirm"],
  ["confirm", "Xác nhận mật khẩu mới", undefined],
] as const;

function AccountForm({ account, googleAccess }: { account: Account; googleAccess?: "only" | "linked" }) {
  const s = useStyles();
  const colors = useColors();
  const { mode, back } = useAccountNavigation();
  const { profile } = useServices();
  const { showToast } = useToast();
  const form = useForm();
  const picker = usePhotoPicker();
  const [draft, setDraft] = useState(() => draftFor(account));
  const [dialog, setDialog] = useState<"discard" | "password" | "photo">();
  const changed = dirty(account, draft);
  const busy = form.busy || picker.busy;
  const active = useRef(false);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const [height, setHeight] = useState<number>();
  const focus = useRef<"fullName" | keyof typeof emptyPasswords>("fullName");
  const positions = useRef({ card: 0, currentPassword: 0, newPassword: 0, confirm: 0 });
  const reveal = useCallback(() => {
    const field = focus.current;
    const pos = positions.current;
    const y = field === "fullName" ? 0 : pos.card + pos[field] - spacing.md;
    // Wait for Android's native focus scroll to finish resizing the viewport.
    requestAnimationFrame(() => scroll.current?.scrollTo({ y: Math.max(0, y), animated: false }));
  }, []);
  useEffect(() => {
    if (Platform.OS !== "android") return;
    const show = Keyboard.addListener("keyboardDidShow", e => setHeight(e.endCoordinates.screenY));
    const hide = Keyboard.addListener("keyboardDidHide", () => setHeight(undefined));
    return () => { show.remove(); hide.remove(); };
  }, []);
  const leave = useCallback(() => {
    if (busy) return;
    Keyboard.dismiss();
    if (changed) setDialog("discard");
    else back();
  }, [back, busy, changed]);
  useFocusEffect(useCallback(() => {
    active.current = true;
    return () => {
      active.current = false;
      setDraft(old => ({ ...old, ...emptyPasswords }));
      setDialog(undefined);
    };
  }, []));
  useFocusEffect(useCallback(() => {
    const listener = BackHandler.addEventListener("hardwareBackPress", () => { leave(); return true; });
    return () => listener.remove();
  }, [leave]));

  function bind(key: "fullName" | keyof typeof emptyPasswords) {
    return { ...form.bind(key), disabled: busy, value: draft[key],
      onFocus: () => { focus.current = key; reveal(); },
      onChangeText: (text: string) => {
        setDraft(old => ({ ...old, [key]: text }));
        if (key !== "fullName" && !changingPassword({ ...draft, [key]: text })) {
          form.setErrors(old => ({ fullName: old.fullName }));
        }
      } };
  }
  async function choose(source: "camera" | "library") {
    setDialog(undefined);
    const added = await picker.pick(source, 1);
    if (added?.[0] && active.current) {
      const avatarUrl = added[0].localUri;
      setDraft(old => ({ ...old, avatarUrl }));
      form.setErrors({});
    }
  }
  function save() {
    setDialog(undefined);
    void form.run(async () => {
      if (draft.avatarUrl && draft.avatarUrl !== account.avatarUrl &&
        !await canReadPhotos([{ localUri: draft.avatarUrl }])) {
        form.setErrors({ form: "Không đọc được ảnh đại diện. Vui lòng chọn lại." });
        return;
      }
      if (!active.current) return;
      const result = await saveDraft(profile, account, draft);
      if (!active.current) return;
      if (!result.ok) {
        const e = result.error;
        const fields = e.fieldErrors;
        if (fields?.currentPassword || fields?.newPassword || fields?.fullName) {
          form.validate({ fullName: fields.fullName?.[0], currentPassword: fields.currentPassword?.[0],
            newPassword: fields.newPassword?.[0] });
        } else form.setErrors({ form: profileError(e, "Không thể lưu thay đổi. Vui lòng thử lại.") });
        return;
      }
      setDraft(old => ({ ...old, ...emptyPasswords }));
      showToast({ type: "success", title: "Đã cập nhật thông tin tài khoản",
        message: changingPassword(draft) ? "Đã đổi mật khẩu thành công." : undefined });
      back();
    });
  }
  function submit() {
    if (!changed || busy || !form.validate(fieldErrors(draft))) return;
    if (changingPassword(draft)) { Keyboard.dismiss(); setDialog("password"); }
    else save();
  }
  return <KeyboardAvoidingView style={[s.root, { maxHeight: height }]} behavior={Platform.OS === "ios" ? "padding" : undefined}>
    <Header mode={mode} title="Tài khoản & Bảo mật" style={s.header} onBack={leave} />
    <ScreenContainer padding={0} edges={["left","right","bottom"]}>
      <ScrollView ref={scroll} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled"
        onLayout={reveal} onContentSizeChange={() => { if (Keyboard.isVisible()) reveal(); }}>
        <Card style={s.card}>
          <View style={s.center}>
            <Avatar name={draft.fullName} uri={draft.avatarUrl} light size={56} />
            <Button title="Đổi ảnh đại diện" variant="ghost" size="sm" loading={picker.busy} disabled={busy}
              onPress={() => { Keyboard.dismiss(); setDialog("photo"); }} />
            {!!picker.error && <Text style={s.error}>{picker.error}</Text>}
            {picker.blocked && <Button title="Mở cài đặt" variant="outline" onPress={picker.settings} />}
          </View>
          <View style={s.group}>
            <Input {...bind("fullName")} label="Họ và tên" autoCapitalize="words" style={s.input} fieldStyle={s.field}
              endAdornment={<Ionicons name="pencil-outline" size={17} color={colors.primary} style={s.pencil} />} />
            <Text style={s.note}>Tên hiển thị dùng chung cho cả Học viên và Gia sư.</Text>
          </View>
          <LockedField label="Email" value={account.email} />
          <View style={s.group}>
            <LockedField label="Số điện thoại" value={account.phone} />
            <Text style={s.note}>Email và số điện thoại dùng để xác thực nên không thể thay đổi tại đây.</Text>
          </View>
        </Card>
        {googleAccess && <Card style={s.card}>
          <Text style={s.title}>Phương thức đăng nhập</Text>
          <Text style={s.note}>{googleAccess === "only" ? "Google" : "Email và mật khẩu · Đã liên kết Google"}</Text>
        </Card>}
        {googleAccess !== "only" && <Card style={s.card} onLayout={e => { positions.current.card = e.nativeEvent.layout.y; }}>
          <View style={s.group}>
            <Text style={s.title}>Đổi mật khẩu (Không bắt buộc)</Text>
            <Text style={s.note}>Bỏ trống cả 3 ô nếu bạn chỉ muốn cập nhật họ tên hoặc ảnh đại diện.</Text>
          </View>
          {passwordFields.map(([key, label, next]) =>
            <View key={key} onLayout={e => { positions.current[key] = e.nativeEvent.layout.y; }}>
              <PasswordInput {...bind(key)} label={undefined} iconToggle autoComplete="off"
                importantForAutofill="no" accessibilityLabel={label} placeholder={label} style={s.input} fieldStyle={s.field}
                startAdornment={<Ionicons name="lock-closed-outline" size={17} color={colors.textSecondary} style={s.lock} />}
                returnKeyType={next ? "next" : "done"} submitBehavior={next ? "submit" : "blurAndSubmit"}
                onSubmitEditing={next ? () => form.focus(next) : submit} />
            </View>)}
        </Card>}
      </ScrollView>
      <View style={s.footer}>
        {!!form.errors.form && <Text accessibilityRole="alert" style={s.error}>{form.errors.form}</Text>}
        <Button title="Lưu thay đổi" disabled={!changed || picker.busy} loading={form.busy} onPress={submit} style={s.field} />
      </View>
    </ScreenContainer>
    <BottomSheet visible={dialog === "photo"} title="Đổi ảnh đại diện" onClose={() => setDialog(undefined)}>
      <Button variant="outline" title="Chụp ảnh" onPress={() => choose("camera")}
        leadingIcon={<Ionicons name="camera-outline" size={21} color={colors.primary} />} />
      <Button variant="outline" title="Chọn từ thư viện" onPress={() => choose("library")}
        leadingIcon={<Ionicons name="images-outline" size={21} color={colors.primary} />} />
    </BottomSheet>
    <ConfirmDialog visible={dialog === "discard"} title="Bỏ thay đổi?" message="Thông tin chưa lưu sẽ bị mất."
      destructive cancelLabel="Ở lại" confirmLabel="Rời đi" onCancel={() => setDialog(undefined)} onConfirm={back} />
    <ConfirmDialog visible={dialog === "password"} title="Đổi mật khẩu?"
      message="Lần đăng nhập tiếp theo, hãy dùng mật khẩu mới." confirmLabel="Lưu thay đổi"
      onCancel={() => setDialog(undefined)} onConfirm={save} />
  </KeyboardAvoidingView>;
}

export default function AccountSecurityScreen() {
  const s = useStyles();
  const { mode, back } = useAccountNavigation();
  const { data, refresh, loading, error } = useCurrentProfile();
  if (data) return <AccountForm key={data.account.id} account={data.account} googleAccess={data.googleAccess} />;
  return <>
    <Header mode={mode} title="Tài khoản & Bảo mật" style={s.header} onBack={back} />
    <ScreenContainer edges={["bottom","left","right"]}>
      {loading ? <Loading /> : <ErrorState title="Không thể tải tài khoản" description={error} onRetry={refresh} />}
    </ScreenContainer>
  </>;
}

const useStyles = makeStyles(colors => StyleSheet.create({
  root: { flex: 1 },
  header: { paddingHorizontal: spacing.sm, minHeight: 62, borderBottomWidth: 1, borderColor: colors.border },
  content: { gap: spacing.smPlus, paddingHorizontal: spacing.md, paddingVertical: spacing.smPlus },
  card: { padding: spacing.smPlus, gap: spacing.smPlus, borderRadius: radius.lg },
  group: { gap: spacing.xs },
  center: { alignItems: "center" },
  label: { color: colors.text, fontSize: typography.fontSize.sm, fontWeight: "600" },
  locked: { flexDirection: "row", backgroundColor: colors.background, borderRadius: radius.md, padding: spacing.smPlus,
    alignItems: "center", gap: spacing.sm, borderWidth: 1, borderColor: colors.border },
  value: { flex: 1, color: colors.textSecondary, fontSize: typography.fontSize.sm },
  title: { color: colors.text, fontSize: typography.fontSize.md, fontWeight: "700" },
  note: { color: colors.textSecondary, fontSize: typography.fontSize.xs, lineHeight: 17 },
  input: { fontSize: typography.fontSize.sm, minHeight: 44, paddingHorizontal: spacing.smPlus },
  field: { borderRadius: radius.md },
  lock: { marginLeft: spacing.smPlus },
  pencil: { marginRight: spacing.smPlus },
  error: { color: colors.errorDark, fontSize: typography.fontSize.sm },
  footer: { paddingHorizontal: spacing.md, paddingVertical: spacing.smPlus, backgroundColor: colors.surface,
    borderTopWidth: 1, borderColor: colors.border, gap: spacing.sm },
}));
