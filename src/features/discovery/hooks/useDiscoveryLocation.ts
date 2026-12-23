import * as Location from "expo-location";
import { currentFix } from "@/services/deviceLocation";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Linking } from "react-native";
import { useServices } from "@/features/auth/providers/AuthProvider";
import type { Coordinates, LocationSelection, PublicLocation } from "@/types/domain";
import { validPoint } from "../utils/mapBridge";
import { resolveSearchPoint } from "../utils/searchLocation";

type Status = "checking" | "undetermined" | "denied" | "blocked" | "disabled" | "failed" | "granted" | "outside";
type Center = LocationSelection & { demo?: boolean };

export function useDiscoveryLocation(autoLocate = true, discovery = false) {
  const { developmentAreas } = useServices();
  const [center, setCenter] = useState<Center>();
  const [permission, setPermission] = useState<Status>(autoLocate ? "checking" : "undetermined");
  const [visible, show] = useState(false);
  const [pinning, setPinning] = useState(false);
  const [pin, setPin] = useState<Coordinates>();
  const version = useRef(0);
  const settings = useRef(false);

  const areas = useRef(new Map<string, string>());
  const point = center?.point;
  const demo = center?.demo;
  useEffect(() => {
    if (discovery || !point || demo) return;
    let active = true;
    const key = point.latitude.toFixed(3) + "," + point.longitude.toFixed(3);
    const showLabel = (label: string) => {
      if (active) setCenter(current => current?.point === point ? { ...current, label } : current);
    };
    const cached = areas.current.get(key);
    if (cached) return showLabel(cached);
    // Only a confirmed point, with existing foreground permission. Never show street or house details.
    void Location.getForegroundPermissionsAsync().then(async permission => {
      if (!permission.granted || !active) return;
      const [area] = await Location.reverseGeocodeAsync(point);
      const label = area?.district || area?.subregion || area?.city || area?.region;
      if (!active || !label) return;
      if (areas.current.size >= 32) areas.current.clear();
      areas.current.set(key, label);
      showLabel(label);
    }).catch(() => { /* The rounded coordinates remain usable. */ });
    return () => { active = false; };
  }, [point, demo, discovery]);

  const confirmSearch = useCallback(async (next: Center, token: number) => {
    const current = () => token === version.current;
    const result = await resolveSearchPoint(next.point, async () => {
      if (next.demo || !(await Location.getForegroundPermissionsAsync()).granted || !current()) return;
      const [area] = await Location.reverseGeocodeAsync(next.point);
      return area;
    }, current);
    if (!result || !current()) return;
    setPinning(false);
    setPin(undefined);
    if (result.outside) {
      setPermission("outside");
      show(true);
      return;
    }
    setPermission(next.source === "gps" ? "granted" : "undetermined");
    setCenter({ ...next, label: next.label || result.label });
    show(false);
  }, []);

  const locate = useCallback(async (request = false) => {
    const token = ++version.current;
    setPermission("checking");
    function issue(state: Status) {
      if (version.current !== token) return;
      setPermission(state);
      show(true);
    }
    try {
      let p = await Location.getForegroundPermissionsAsync();
      if (token !== version.current) return;
      if (!p.granted && request && p.canAskAgain) p = await Location.requestForegroundPermissionsAsync();
      if (!p.granted) {
        issue(!p.canAskAgain ? "blocked" : p.status === "denied" ? "denied" : "undetermined");
        return;
      }
      if (!(await Location.hasServicesEnabledAsync())) return issue("disabled");
      if (token !== version.current) return;
      show(true);
      const position = await currentFix(Location, Location.Accuracy.Balanced);
      if (token !== version.current) return;
      if (!validPoint(position.coords)) return issue("failed");
      const { latitude, longitude } = position.coords;
      if (discovery) return confirmSearch({ source: "gps", point: { latitude, longitude } }, token);
      setPermission("granted");
      setCenter({ source: "gps", point: { latitude, longitude } });
      setPinning(false);
      show(false);
    } catch { issue("failed"); }
  }, [discovery, confirmSearch]);

  useEffect(() => {
    if (autoLocate) void locate();
    const listener = AppState.addEventListener("change", state => {
      if (state === "active" && settings.current) {
        settings.current = false;
        void locate();
      }
    });
    return () => { version.current++; listener.remove(); };
  }, [locate, autoLocate]);

  function cancelGps() {
    version.current++;
    setPermission(old => old === "checking" ? "undetermined" : old);
    show(false);
  }
  function choose(point: Coordinates, area?: PublicLocation) {
    if (!validPoint(point)) return;
    cancelGps();
    if (discovery) {
      setPermission("checking");
      return void confirmSearch({ point, source: "manual", label: area?.label, demo: !!area }, version.current);
    }
    setCenter({ point, source: "manual", label: area?.label, demo: !!area });
    setPinning(false);
    setPin(undefined);
  }
  function startPin() {
    cancelGps();
    setPin(undefined);
    setPinning(true);
  }
  function openSettings() {
    settings.current = true;
    const token = version.current;
    void Linking.openSettings().catch(() => {
      settings.current = false;
      if (token === version.current) setPermission("failed");
    });
  }
  return { center, permission, visible, show, cancelGps, locate, openSettings, choose, pinning, pin, setPin,
    startPin, cancelPin: () => { cancelGps(); setPinning(false); setPin(undefined); if (!center) show(true); },
    areas: __DEV__ ? developmentAreas : undefined };
}
