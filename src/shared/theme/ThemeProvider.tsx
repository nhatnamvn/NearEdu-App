import * as SecureStore from "expo-secure-store";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type PropsWithChildren } from "react";
import { Appearance, AppState, Platform, useColorScheme } from "react-native";
import { colors, darkColors, type Palette } from "./colors";
import { preferenceStore, resolveTheme, type ResolvedTheme, type ThemePreference } from "./preference";

const key = "nearedu.device.theme";
function deviceStore() {
  return preferenceStore({
    async read() {
      return Platform.OS === "web" ? localStorage.getItem(key) : SecureStore.getItemAsync(key);
    },
    async write(value) {
      if (Platform.OS === "web") localStorage.setItem(key, value);
      else await SecureStore.setItemAsync(key, value);
    },
  });
}

const ThemeContext = createContext<{
  preference: ThemePreference;
  resolved: ResolvedTheme;
  select: (value: ThemePreference) => void;
  error: "read" | "write" | null;
} | null>(null);

export function DeviceThemeProvider({ children }: PropsWithChildren) {
  const [store] = useState(deviceStore);
  const [preference, setPreference] = useState<ThemePreference>();
  const [error, setError] = useState<"read" | "write" | null>(null);
  const scheme = useColorScheme();
  const [foreground, refresh] = useState(0);
  const resolved = useMemo(() => resolveTheme(preference ?? "system",
    Appearance.getColorScheme() ?? scheme), [scheme, preference, foreground]);

  useEffect(() => {
    let active = true;
    void store.load().then(({ value, failed }) => {
      if (!active) return;
      setError(failed ? "read" : null);
      setPreference(value);
    });
    const listener = AppState.addEventListener("change", state => {
      if (state === "active") refresh(n => n + 1);
    });
    return () => { active = false; listener.remove(); };
  }, [store]);

  const select = useCallback((choice: ThemePreference) => {
    setPreference(choice);
    setError(null);
    void store.save(choice, failed => setError(failed ? "write" : null));
  }, [store]);
  const value = useMemo(() => preference ? { preference, resolved, select, error } : null,
    [preference, resolved, select, error]);
  // Leave the native splash in place until hydration has finished.
  return value && <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useDeviceTheme() {
  const value = useContext(ThemeContext);
  if (!value) throw new Error("Missing DeviceThemeProvider");
  return value;
}

export function useColors(): Palette {
  return useDeviceTheme().resolved === "dark" ? darkColors : colors;
}

// Build each sheet once. Consumers subscribe without remounting their subtree.
export function makeStyles<T>(build: (palette: Palette) => T) {
  const light = build(colors);
  const dark = build(darkColors);
  return function usePaletteStyles() {
    return useColors() === darkColors ? dark : light;
  };
}
