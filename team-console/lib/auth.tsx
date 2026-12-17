"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api, ApiError, readToken, writeToken } from "./api";
import type { UserDTO } from "./types";

type AuthContextValue = {
  user: UserDTO | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<UserDTO>;
  signOut: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserDTO | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const token = readToken();
    const restore: Promise<UserDTO | null> = token
      ? api
          .me()
          .then((result) => result.user)
          .catch((error) => {
            // Only an explicit rejection invalidates the stored session.
            if (error instanceof ApiError && error.status >= 400 && error.status < 500) writeToken(null);
            return null;
          })
      : Promise.resolve(null);

    restore.then((restored) => {
      if (cancelled) return;
      setUser(restored);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const result = await api.signIn({ email, password });
    if (result.user.role === "customer") {
      await api.logout(result.token).catch(() => undefined);
      throw new ApiError(403, "This console is for café team members. Use the customer app to order.");
    }
    writeToken(result.token);
    setUser(result.user);
    return result.user;
  }, []);

  const signOut = useCallback(() => {
    void api.logout().catch(() => undefined);
    writeToken(null);
    setUser(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ user, loading, signIn, signOut }),
    [user, loading, signIn, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
