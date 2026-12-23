import { makeStyles, useColors } from "@/shared/theme/ThemeProvider";
import Ionicons from "@expo/vector-icons/Ionicons";
import type { ReactNode } from "react";
import { Modal as NativeModal, ScrollView, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { radius, spacing, typography } from "@/shared/theme";
import { ModalToastHost } from "../common/Toast";
import { IconButton } from "./IconButton";

export interface ModalProps {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  closeLabel?: string;
  style?: StyleProp<ViewStyle>;
}

export function Modal({ visible, title, onClose, children, closeLabel = "Đóng", style }: ModalProps) {
  const styles = useStyles();
  const colors = useColors();
  return (
    <NativeModal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <SafeAreaProvider>
        <View style={styles.backdrop} />
        <SafeAreaView style={styles.container}>
          <View accessibilityViewIsModal onAccessibilityEscape={onClose} style={[styles.panel, style]}>
            <View style={styles.header}>
              <Text accessibilityRole="header" style={styles.title}>{title}</Text>
              <IconButton accessibilityLabel={closeLabel} onPress={onClose} icon={<Ionicons name="close" color={colors.textSecondary} size={spacing.lg} />} />
            </View>
            <ScrollView bounces={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.body}>
              {children}
            </ScrollView>
          </View>
        </SafeAreaView>
        <ModalToastHost visible={visible} />
      </SafeAreaProvider>
    </NativeModal>
  );
}

const useStyles = makeStyles(colors => StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: colors.overlay },
  container: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing.md },
  panel: {
    width: "100%", maxWidth: 480, maxHeight: "100%", flexShrink: 1,
    backgroundColor: colors.surface, borderRadius: radius.xl, padding: spacing.md,
  },
  header: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  title: { flex: 1, color: colors.text, fontSize: typography.fontSize.lg, fontWeight: typography.fontWeight.bold },
  body: { paddingTop: spacing.sm, gap: spacing.md },
}));
