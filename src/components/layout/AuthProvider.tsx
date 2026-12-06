"use client";

import * as React from "react";
import { SessionUser } from "@/lib/contracts/api";
import { apiRequest, setMemoryToken } from "@/lib/api-client";

interface AuthContextValue {
  user: SessionUser | null;
  loading: boolean;
  refreshUser: () => Promise<SessionUser | null>;
  setAuthenticated: (user: SessionUser, token?: string) => void;
  logout: () => Promise<void>;
}

const AuthContext = React.createContext<AuthContextValue>({
  user: null,
  loading: true,
  refreshUser: async () => null,
  setAuthenticated: () => {},
  logout: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = React.useState<SessionUser | null>(null);
  const [loading, setLoading] = React.useState(true);

  const refreshUser = React.useCallback(async () => {
    try {
      const data = await apiRequest<{ user: SessionUser }>("/api/v1/auth/me");
      setUser(data.user);
      return data.user;
    } catch {
      setUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  const setAuthenticated = React.useCallback((nextUser: SessionUser, token?: string) => {
    if (token) setMemoryToken(token);
    setUser(nextUser);
    setLoading(false);
  }, []);

  const logout = React.useCallback(async () => {
    try {
      await apiRequest("/api/v1/auth/logout", { method: "POST" });
    } catch {
      // ignore
    }
    setMemoryToken(null);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{ user, loading, refreshUser, setAuthenticated, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return React.useContext(AuthContext);
}
