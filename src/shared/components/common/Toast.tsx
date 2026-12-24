import { makeStyles, useColors } from "@/shared/theme/ThemeProvider";
import Ionicons from "@expo/vector-icons/Ionicons";
import { createContext, useContext, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type PropsWithChildren } from "react";
import { AccessibilityInfo, Animated, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { radius, shadows, spacing, typography } from "../../theme";
import { Button } from "../ui/Button";
import { IconButton } from "../ui/IconButton";

const useTones = makeStyles(colors => ({
  success: ["checkmark-circle", colors.successDark],
  error: ["alert-circle", colors.errorDark],
  warning: ["warning", colors.warningDark],
  info: ["information-circle", colors.primary],
} as const));

export interface ToastOptions {
  type: keyof ReturnType<typeof useTones>;
  title: string;
  message?: string;
  duration?: number;
  position?: "top" | "bottom";
  action?: { label: string; onPress: () => void };
}

type Entry = ToastOptions & { id: number };
interface ToastAPI {
  showToast: (options: ToastOptions) => void;
  closeToast: () => void;
}
const API = createContext<ToastAPI | null>(null);
const Layer = createContext<{
  current?: Entry;
  host?: string;
  register: (id: string) => () => void;
} | null>(null);

export function useToast() {
  const api = useContext(API);
  if (!api) throw new Error("useToast requires ToastProvider");
  return api;
}

export function ToastProvider({ children }: PropsWithChildren) {
  const sequence = useRef(0);
  const [queue, setQueue] = useState<Entry[]>([]);
  const [hosts, setHosts] = useState<string[]>([]);
  const current = queue[0];
  const api = useMemo<ToastAPI>(() => ({
    showToast(options) {
      const entry = { ...options, id: ++sequence.current };
      setQueue(items => [...items, entry]);
    },
    closeToast() { setQueue(items => items.slice(1)); },
  }), []);

  useEffect(() => {
    if (!current) return;
    AccessibilityInfo.announceForAccessibility([current.title, current.message, current.action?.label].filter(Boolean).join(". "));
    const timer = setTimeout(() => {
      setQueue(items => items[0] === current ? items.slice(1) : items);
    }, current.duration ?? 3000);
    return () => clearTimeout(timer);
  }, [current]);

  // Only the top native modal paints the active toast. Moving it does not restart its timer.
  const register = useMemo(() => (id: string) => {
    setHosts(ids => [...ids, id]);
    return () => setHosts(ids => ids.filter(item => item !== id));
  }, []);
  const host = hosts[hosts.length - 1];
  return (
    <API.Provider value={api}>
      <Layer.Provider value={{ current, host, register }}>
        {children}
        {!host && current && <Toast key={current.id} entry={current} />}
      </Layer.Provider>
    </API.Provider>
  );
}

export function ModalToastHost({ visible }: { visible: boolean }) {
  const id = useId();
  const layer = useContext(Layer);
  const register = layer?.register;
  useLayoutEffect(() => {
    if (visible && register) return register(id);
  }, [visible, id, register]);
  return visible && layer?.host === id && layer.current
    ? <Toast key={layer.current.id} entry={layer.current} /> : null;
}

function Toast({ entry }: { entry: Entry }) {
  const tones = useTones();
  const styles = useStyles();
  const colors = useColors();
  const { closeToast } = useToast();
  const insets = useSafeAreaInsets();
  const [opacity] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const fade = Animated.timing(opacity, { toValue: 1, duration: 160, useNativeDriver: true });
    fade.start();
    return () => fade.stop();
  }, [opacity]);
  const [name, color] = tones[entry.type];
  const position = entry.position ?? "top";
  return (
    <Animated.View style={[styles.toast, {
      opacity, [position]: insets[position] + spacing.sm,
      left: insets.left + spacing.md, right: insets.right + spacing.md,
      // Leave the Expo development menu bubble outside the close button's hit area.
      paddingRight: __DEV__ && position === "top" ? spacing.xxl : 0,
    }]}>
      <Ionicons name={name} size={spacing.lg} color={color} />
      <View style={styles.copy}>
        <Text style={styles.title}>{entry.title}</Text>
        {!!entry.message && <Text style={styles.message}>{entry.message}</Text>}
        {entry.action && <Button title={entry.action.label} size="sm" variant="ghost"
          onPress={() => { closeToast(); entry.action?.onPress(); }} />}
      </View>
      <IconButton accessibilityLabel="Đóng thông báo" onPress={closeToast}
        icon={<Ionicons name="close" size={spacing.lg} color={colors.text} />} />
    </Animated.View>
  );
}

const useStyles = makeStyles(colors => StyleSheet.create({
  toast: { ...shadows.card, position: "absolute", zIndex: 10, flexDirection: "row", alignItems: "center",
    backgroundColor: colors.elevated, borderWidth: 1, borderColor: colors.border, borderRadius: radius.xl,
    gap: spacing.sm, paddingLeft: spacing.md, paddingVertical: spacing.sm },
  copy: { flex: 1, gap: spacing.xs },
  title: { fontSize: typography.fontSize.md, fontWeight: typography.fontWeight.bold, color: colors.text },
  message: { fontSize: typography.fontSize.sm, color: colors.textSecondary },
}));
