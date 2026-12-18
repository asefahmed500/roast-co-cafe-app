import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { UserDTO } from "../../shared/types";
import { api, setAuthToken } from "@/lib/api";
import { getStored, removeStored, setStored } from "@/lib/storage";

const TOKEN_KEY = "roastco.token";

type AuthContextValue = {
  user: UserDTO | null;
  ready: boolean;
  signIn: (email: string, password: string) => Promise<UserDTO>;
  signUp: (name: string, email: string, password: string) => Promise<UserDTO>;
  signInDemo: () => Promise<UserDTO>;
  signOut: () => Promise<void>;
  refreshUser: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserDTO | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const boot = async () => {
      const stored = await getStored(TOKEN_KEY);
      if (cancelled) return;
      if (!stored) {
        setReady(true);
        return;
      }
      setAuthToken(stored);
      try {
        const result = await api.me();
        if (!cancelled) setUser(result.user);
      } catch {
        setAuthToken(null);
        await removeStored(TOKEN_KEY);
      } finally {
        if (!cancelled) setReady(true);
      }
    };
    void boot();
    return () => {
      cancelled = true;
    };
  }, []);

  const accept = useCallback(async (result: { token: string; user: UserDTO }): Promise<UserDTO> => {
    setAuthToken(result.token);
    await setStored(TOKEN_KEY, result.token);
    setUser(result.user);
    return result.user;
  }, []);

  const signIn = useCallback(
    async (email: string, password: string) => accept(await api.login({ email, password })),
    [accept],
  );

  const signUp = useCallback(
    async (name: string, email: string, password: string) => accept(await api.register({ name, email, password })),
    [accept],
  );

  const signInDemo = useCallback(async () => accept(await api.demo()), [accept]);

  const signOut = useCallback(async () => {
    await api.logout().catch(() => undefined);
    setAuthToken(null);
    await removeStored(TOKEN_KEY);
    setUser(null);
  }, []);

  const refreshUser = useCallback(async () => {
    const result = await api.me();
    setUser(result.user);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ user, ready, signIn, signUp, signInDemo, signOut, refreshUser }),
    [user, ready, signIn, signUp, signInDemo, signOut, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
