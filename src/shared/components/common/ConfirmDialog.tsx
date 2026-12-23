import { makeStyles } from "@/shared/theme/ThemeProvider";
import { StyleSheet, Text, View } from "react-native";
import { spacing, typography } from "../../theme";
import { Button } from "../ui/Button";
import { Modal, type ModalProps } from "../ui/Modal";

export interface ConfirmDialogProps extends Omit<ModalProps, "children" | "onClose"> {
  message: string;
  onCancel: () => void;
  onConfirm: () => void;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  loading?: boolean;
}

export function ConfirmDialog({
  message, onConfirm, onCancel, confirmLabel = "Xác nhận", cancelLabel = "Hủy", destructive = false, loading = false, ...props
}: ConfirmDialogProps) {
  const styles = useStyles();
  return (
    <Modal {...props} onClose={onCancel}>
      <Text style={styles.message}>{message}</Text>
      <View style={styles.actions}>
        <Button variant="outline" title={cancelLabel} disabled={loading} onPress={onCancel} />
        <Button variant={destructive ? "danger" : "primary"} title={confirmLabel} loading={loading} onPress={onConfirm} />
      </View>
    </Modal>
  );
}

const useStyles = makeStyles(colors => StyleSheet.create({
  message: { color: colors.textSecondary, fontSize: typography.fontSize.md },
  actions: { flexDirection: "row", flexWrap: "wrap", justifyContent: "flex-end", gap: spacing.sm },
}));
