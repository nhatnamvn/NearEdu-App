import type * as Location from "expo-location";

type Device = Pick<typeof Location, "getForegroundPermissionsAsync" | "requestForegroundPermissionsAsync"
  | "hasServicesEnabledAsync" | "getCurrentPositionAsync">;

export async function currentFix(device: Device, accuracy: Location.Accuracy, timeoutMs = 14000) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      device.getCurrentPositionAsync({ accuracy, mayShowUserSettingsDialog: false }),
      new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error("GPS timeout")), timeoutMs); }),
    ]);
  } finally { clearTimeout(timer); }
}

export async function permissionState(device: Device, request = false) {
  try {
    if (!await device.hasServicesEnabledAsync()) return "disabled";
    let permission = await device.getForegroundPermissionsAsync();
    if (!permission.granted && request && permission.canAskAgain) {
      permission = await device.requestForegroundPermissionsAsync();
    }
    if (permission.granted) return "granted";
    return !permission.canAskAgain ? "blocked" : permission.status === "denied" ? "denied" : "undetermined";
  } catch { return "failed"; }
}
