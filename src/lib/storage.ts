/** Key-value storage that works on web (localStorage) and native (SecureStore). */
import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";

const memory = new Map<string, string>();

export async function getStored(key: string): Promise<string | null> {
  if (Platform.OS === "web") {
    try {
      return localStorage.getItem(key);
    } catch {
      return memory.get(key) ?? null;
    }
  }
  try {
    return await SecureStore.getItemAsync(key);
  } catch {
    return memory.get(key) ?? null;
  }
}

export async function setStored(key: string, value: string): Promise<void> {
  memory.set(key, value);
  if (Platform.OS === "web") {
    try {
      localStorage.setItem(key, value);
    } catch {
      // Private modes can refuse storage; the in-memory copy still works.
    }
    return;
  }
  try {
    await SecureStore.setItemAsync(key, value);
  } catch {
    // Keep the in-memory copy.
  }
}

export async function removeStored(key: string): Promise<void> {
  memory.delete(key);
  if (Platform.OS === "web") {
    try {
      localStorage.removeItem(key);
    } catch {
      // Ignore.
    }
    return;
  }
  try {
    await SecureStore.deleteItemAsync(key);
  } catch {
    // Ignore.
  }
}

export async function getJson<T>(key: string): Promise<T | null> {
  const raw = await getStored(key);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export async function setJson(key: string, value: unknown): Promise<void> {
  await setStored(key, JSON.stringify(value));
}
