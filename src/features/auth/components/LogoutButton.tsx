import { useColors } from "@/shared/theme/ThemeProvider";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useState } from "react";
import { Button, ConfirmDialog, useToast } from "@/shared/components";
import { radius } from "@/shared/theme";
import { useAuth } from "../providers/AuthProvider";
import { useForm } from "../hooks/useForm";

export function LogoutButton({ menu = false }: { menu?: boolean }) {
  const colors = useColors();
  const { signOut } = useAuth();
  const { showToast } = useToast();
  const { run, busy } = useForm();
  const [open, setOpen] = useState(false);
  function confirm() {
    void run(async () => {
      try {
        const error = await signOut();
        if (error) showToast({ title: "Không thể đăng xuất", message: error.message, type: "error" });
      } catch {
        showToast({ title: "Đăng xuất thất bại. Vui lòng thử lại.", type: "error" });
      } finally { setOpen(false); }
    });
  }
  return <>
    <Button title="Đăng xuất" variant="outline" loading={busy} onPress={() => setOpen(true)}
      style={menu ? { borderWidth: 0, justifyContent: "flex-start", paddingHorizontal: 12, minHeight: 52 } : { borderColor: colors.error, borderRadius: radius.md, backgroundColor: colors.surface }}
      labelStyle={{ color: colors.errorDark }}
      leadingIcon={<Ionicons name="log-out-outline" size={20} color={colors.errorDark} />} />
    <ConfirmDialog visible={open} title="Đăng xuất?" message="Bạn sẽ cần đăng nhập lại để sử dụng NearEdu."
      destructive confirmLabel="Đăng xuất" loading={busy} onCancel={() => { if (!busy) setOpen(false); }} onConfirm={confirm} />
  </>;
}
