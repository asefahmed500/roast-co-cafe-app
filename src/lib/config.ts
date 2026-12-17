/** Resolves the API origin for every platform. */
import Constants from "expo-constants";

const extra = (Constants.expoConfig?.extra ?? {}) as { apiUrl?: string };

export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? extra.apiUrl ?? "http://127.0.0.1:8787").replace(
  /\/$/,
  "",
);
