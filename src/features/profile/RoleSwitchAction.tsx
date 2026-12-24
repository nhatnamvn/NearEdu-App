import { makeStyles, useColors } from "@/shared/theme/ThemeProvider";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { useAuth, useServices } from "@/features/auth/providers/AuthProvider";
import { useForm } from "@/features/auth/hooks/useForm";
import { ConfirmDialog, useToast } from "@/shared/components";
import { useActiveMode } from "@/shared/providers/ActiveModeProvider";
import { radius, spacing, typography } from "@/shared/theme";
import { checkMode, type ModeDecision } from "./account";
import { profileError } from "./useCurrentProfile";

export function RoleSwitchAction({ userId }: { userId?: string }) {
  const s = useStyles();
  const colors = useColors();
  const { mode } = useActiveMode();
  const { applyMode } = useAuth();
  const api = useServices();
  const { showToast } = useToast();
  const { busy, run, errors } = useForm();
  const [decision, setDecision] = useState<ModeDecision>();
  const active = useRef(false);
  const request = useRef(0);
  useEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);
  useFocusEffect(useCallback(() => () => { request.current++; setDecision(undefined); }, []));
  const forward = mode === "learner";
  const name = forward ? "Gia sư" : "Học viên";
  const setup = decision?.setup;
  const title = setup ? (setup === "missing" ? "Tạo hồ sơ Gia sư?" : "Hoàn thiện hồ sơ Gia sư?") :
    "Chuyển sang Chế độ " + name + "?";
  const message = setup ? "Bạn cần hoàn tất hồ sơ trước khi nhận lớp. Bạn có thể quay lại Học viên bất cứ lúc nào." :
    decision?.restricted ? "Bạn vẫn có thể xem hồ sơ. Quyền nhận lớp đang tạm dừng do điểm uy tín gia sư." :
    "Bạn sẽ tiếp tục dùng tài khoản hiện tại. Lịch học và lịch dạy được giữ nguyên.";

  function start() {
    void run(async () => {
      const id = ++request.current;
      const result = await checkMode(api, forward ? "tutor" : "learner", userId);
      if (!active.current || id !== request.current) return;
      if (result.ok) setDecision(result.data);
      else showToast({ type: "error", title: profileError(result.error,
        "Không tải được hồ sơ để chuyển chế độ. Vui lòng thử lại.") });
    });
  }
  function confirm() {
    if (!decision || !active.current) return;
    setDecision(undefined);
    if (!applyMode(decision.mode, decision.tutorActive)) {
      showToast({ type: "error", title: "Chưa thể chuyển chế độ. Vui lòng thử lại." });
    } else if (!setup) {
      showToast({ type: decision.restricted ? "warning" : "success", title: "Đã chuyển sang Chế độ " + name,
        message: decision.restricted ? "Tạm dừng nhận lớp do uy tín gia sư." : undefined });
    }
  }

  return <>
    {forward ? <Pressable accessibilityRole="button" disabled={busy} onPress={start}
      style={({ pressed }) => [s.banner, pressed && s.pressed]}>
      <Text style={s.hint}>Dùng chung tài khoản hiện tại để nhận dạy kèm</Text>
      <View style={s.row}>
        <Ionicons name="school-outline" size={21} color={colors.white} />
        <Text style={s.title}>Chuyển sang Chế độ Gia sư</Text>
        <View style={s.arrow}>{busy ? <ActivityIndicator color={colors.white} /> :
          <Ionicons name="arrow-forward" size={19} color={colors.white} />}</View>
      </View>
    </Pressable> : <Pressable accessibilityRole="button" disabled={busy} onPress={start}
      style={({ pressed }) => [s.row, s.return, pressed && s.pressed]}>
      <View style={s.school}><Ionicons name="school-outline" size={22} color={colors.white} /></View>
      <View style={s.copy}>
        <Text style={s.returnTitle}>Chuyển về Chế độ Học viên</Text>
        <Text style={s.hint}>Tìm gia sư và quản lý lịch học của bạn</Text>
      </View>
      {busy ? <ActivityIndicator color={colors.white} /> : <Ionicons name="arrow-forward" size={20} color={colors.white} />}
    </Pressable>}
    {!!errors.form && <Text style={s.error}>{errors.form}</Text>}
    <ConfirmDialog visible={!!decision} title={title} message={message} confirmLabel={setup ? "Thiết lập" : "Chuyển"}
      onCancel={() => setDecision(undefined)} onConfirm={confirm} />
  </>;
}

const useStyles = makeStyles(colors => StyleSheet.create({
  banner: { padding: spacing.md, backgroundColor: colors.secondaryAction, gap: spacing.xs, borderRadius: radius.lg,
    experimental_backgroundImage: `linear-gradient(135deg, ${colors.secondaryAction} 0%, ${colors.pressed} 100%)` },
  hint: { fontSize: typography.fontSize.xs, color: colors.onAction, fontWeight: "500" },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  title: { flex: 1, color: colors.white, fontSize: 15, fontWeight: "700" },
  arrow: { backgroundColor: colors.white + "26", borderRadius: radius.full, width: spacing.xl,
    height: spacing.xl, alignItems: "center", justifyContent: "center" },
  pressed: { opacity: 0.86 },
  return: { padding: spacing.smPlus, backgroundColor: colors.primaryAction, borderRadius: radius.lg },
  school: { padding: spacing.sm, backgroundColor: colors.white + "26", borderRadius: radius.md },
  copy: { flex: 1, gap: spacing.xs },
  returnTitle: { color: colors.white, fontSize: typography.fontSize.sm, fontWeight: "700" },
  error: { color: colors.errorDark },
}));
