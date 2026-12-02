import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const AUTH_TOKEN_KEY = "auth.jwt";
let inMemoryAuthToken: string | null = null;

export async function saveAuthToken(token: string, persistent = true): Promise<void> {
  if (Platform.OS === "web") {
    await clearAuthToken();
    inMemoryAuthToken = token;
    try {
      const storage = persistent ? window.localStorage : window.sessionStorage;
      storage.setItem(AUTH_TOKEN_KEY, token);
    } catch {
      // Storage can be disabled by browser privacy settings; keep this session usable.
    }
    return;
  }

  try {
    if (typeof SecureStore.setItemAsync === "function") {
      await SecureStore.setItemAsync(AUTH_TOKEN_KEY, token);
      return;
    }
  } catch {
  }

  inMemoryAuthToken = token;
}

export async function getAuthToken(): Promise<string | null> {
  if (Platform.OS === "web") {
    for (const storageName of ["sessionStorage", "localStorage"] as const) {
      try {
        const token = window[storageName].getItem(AUTH_TOKEN_KEY);
        if (token) return token;
      } catch {
        // One storage area may be unavailable while the other remains usable.
      }
    }
    return inMemoryAuthToken;
  }

  try {
    if (typeof SecureStore.getItemAsync === "function") {
      const token = await SecureStore.getItemAsync(AUTH_TOKEN_KEY);
      if (token) {
        return token;
      }
    }
  } catch {
  }

  return inMemoryAuthToken;
}

export async function clearAuthToken(): Promise<void> {
  inMemoryAuthToken = null;
  if (Platform.OS === "web") {
    for (const storageName of ["sessionStorage", "localStorage"] as const) {
      try {
        window[storageName].removeItem(AUTH_TOKEN_KEY);
      } catch {
      }
    }
    return;
  }

  try {
    if (typeof SecureStore.deleteItemAsync === "function") {
      await SecureStore.deleteItemAsync(AUTH_TOKEN_KEY);
    }
  } catch {
  }

  inMemoryAuthToken = null;
}
