import * as SecureStore from "expo-secure-store";

// OWASP M1/M9: Store JWT access tokens exclusively in encrypted hardware-backed SecureStore, never AsyncStorage.
const ACCESS_TOKEN_KEY = "nearedu.access_token";
const USER_ID_KEY = "nearedu.user_id";

let memoryToken: string | null = null;
let memoryUserId: string | null = null;
let hydrated = false;

export async function hydrateSessionTokens(): Promise<void> {
  if (hydrated) return;
  try {
    const [token, uid] = await Promise.all([
      SecureStore.getItemAsync(ACCESS_TOKEN_KEY),
      SecureStore.getItemAsync(USER_ID_KEY),
    ]);
    memoryToken = token || null;
    memoryUserId = uid || null;
  } catch {
    // Web or test environment without SecureStore falls back to RAM only.
  } finally {
    hydrated = true;
  }
}

export async function getAccessToken(): Promise<string | null> {
  await hydrateSessionTokens();
  return memoryToken;
}

export async function getStoredUserId(): Promise<string | null> {
  await hydrateSessionTokens();
  return memoryUserId;
}

export async function saveSessionTokens(token: string, userId: string): Promise<void> {
  memoryToken = token;
  memoryUserId = userId;
  hydrated = true;
  try {
    await Promise.all([
      SecureStore.setItemAsync(ACCESS_TOKEN_KEY, token),
      SecureStore.setItemAsync(USER_ID_KEY, userId),
    ]);
  } catch {
    // RAM cache still holds token for the active session.
  }
}

export async function clearSessionTokens(): Promise<void> {
  memoryToken = null;
  memoryUserId = null;
  hydrated = true;
  try {
    await Promise.all([
      SecureStore.deleteItemAsync(ACCESS_TOKEN_KEY),
      SecureStore.deleteItemAsync(USER_ID_KEY),
    ]);
  } catch {
    // Ignore storage deletion errors.
  }
}
