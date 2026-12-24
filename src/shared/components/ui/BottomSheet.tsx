import { makeStyles, useColors } from "@/shared/theme/ThemeProvider";
import Ionicons from "@expo/vector-icons/Ionicons";
import type { ReactNode } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View, type ViewStyle } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { radius, spacing, typography } from "../../theme";
import { ModalToastHost } from "../common/Toast";
import { IconButton } from "./IconButton";

export interface BottomSheetProps {
  visible: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  headerAction?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  showHandle?: boolean;
  closeOnBackdropPress?: boolean;
  maxHeight?: ViewStyle["maxHeight"];
}

export function BottomSheet({
  visible, onClose, title, description, headerAction, children, footer,
  showHandle = true, closeOnBackdropPress = true, maxHeight = "90%",
}: BottomSheetProps) {
  const styles = useStyles();
  const colors = useColors();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <SafeAreaProvider>
        <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === "ios" ? "padding" : "height"}>
          <Pressable accessible={false} style={styles.overlay} disabled={!closeOnBackdropPress} onPress={onClose} />
          <SafeAreaView edges={["top"]} style={styles.frame} pointerEvents="box-none">
            <SafeAreaView edges={["bottom", "left", "right"]} accessibilityViewIsModal
              onAccessibilityEscape={onClose} style={[styles.panel, { maxHeight }]}>
              {showHandle && <View style={styles.handle} />}
              <View style={styles.header}>
                <Text accessibilityRole="header" style={styles.title}>{title}</Text>
                {headerAction}
                <IconButton accessibilityLabel="Đóng" onPress={onClose}
                  icon={<Ionicons name="close" size={spacing.lg} color={colors.text} />} />
              </View>
              <ScrollView keyboardShouldPersistTaps="handled" style={styles.scroll} contentContainerStyle={styles.body}>
                {!!description && <Text style={styles.description}>{description}</Text>}
                {children}
              </ScrollView>
              {footer && <View style={styles.footer}>{footer}</View>}
            </SafeAreaView>
          </SafeAreaView>
        </KeyboardAvoidingView>
        <ModalToastHost visible={visible} />
      </SafeAreaProvider>
    </Modal>
  );
}

const useStyles = makeStyles(colors => StyleSheet.create({
  root: { flex: 1 },
  overlay: { ...StyleSheet.absoluteFill, backgroundColor: colors.overlay },
  frame: { flex: 1, justifyContent: "flex-end" },
  panel: { flexShrink: 1, backgroundColor: colors.elevated, borderTopLeftRadius: radius.xxl,
    borderTopRightRadius: radius.xxl, paddingTop: spacing.sm },
  handle: { width: spacing.xlPlus, height: spacing.xs, borderRadius: radius.full, alignSelf: "center", backgroundColor: colors.border },
  header: { flexDirection: "row", alignItems: "center", paddingLeft: spacing.md, paddingRight: spacing.xs },
  title: { flex: 1, fontSize: typography.fontSize.lg, fontWeight: typography.fontWeight.bold, color: colors.text },
  description: { color: colors.textSecondary, fontSize: typography.fontSize.md },
  scroll: { flexGrow: 0, flexShrink: 1 },
  body: { padding: spacing.md, gap: spacing.md },
  footer: { padding: spacing.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
}));
