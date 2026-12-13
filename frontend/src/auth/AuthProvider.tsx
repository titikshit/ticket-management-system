import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api, ensureSession, getAccessToken, onExpired, setAccessToken } from "../api/client";
import { decodeAccessToken } from "../lib/jwt";
import type { User } from "../api/types";

const STORAGE_KEY = "stagedoor.user";

interface AuthContextValue {
  user: User | null;
  isAdmin: boolean;
  booting: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (name: string, email: string, password: string) => Promise<User>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function readStoredUser(): User | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    return null;
  }
}

function storeUser(user: User | null): void {
  if (user) localStorage.setItem(STORAGE_KEY, JSON.stringify(user));
  else localStorage.removeItem(STORAGE_KEY);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(() => readStoredUser());
  const [tokenRole, setTokenRole] = useState<"USER" | "ADMIN" | null>(null);
  const [booting, setBooting] = useState(true);
  const queryClient = useQueryClient();

  useEffect(() => {
    let cancelled = false;

    async function boot() {
      if (!readStoredUser()) {
        setBooting(false);
        return;
      }

      try {
        const ok = await ensureSession();
        if (!ok) throw new Error("session expired");
        const token = getAccessToken();
        if (!cancelled) setTokenRole(token ? (decodeAccessToken(token)?.role ?? null) : null);
      } catch {
        if (!cancelled) {
          storeUser(null);
          setUser(null);
        }
      } finally {
        if (!cancelled) setBooting(false);
      }
    }

    void boot();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    onExpired(() => {
      storeUser(null);
      setUser(null);
      setTokenRole(null);
      queryClient.clear();
      window.location.assign("/login?expired=1");
    });
  }, [queryClient]);

  const login = useCallback(async (email: string, password: string) => {
    const result = await api.login({ email, password });
    setAccessToken(result.accessToken);
    storeUser(result.user);
    setUser(result.user);
    setTokenRole(decodeAccessToken(result.accessToken)?.role ?? result.user.role);
    return result.user;
  }, []);

  const register = useCallback(async (name: string, email: string, password: string) => {
    const result = await api.register({ name, email, password });
    setAccessToken(result.accessToken);
    storeUser(result.user);
    setUser(result.user);
    setTokenRole(decodeAccessToken(result.accessToken)?.role ?? result.user.role);
    return result.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } finally {
      setAccessToken(null);
      storeUser(null);
      setUser(null);
      setTokenRole(null);
      queryClient.clear();
    }
  }, [queryClient]);

  const isAdmin = (tokenRole ?? user?.role) === "ADMIN";

  const value = useMemo<AuthContextValue>(
    () => ({ user, isAdmin, booting, login, register, logout }),
    [user, isAdmin, booting, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }

  return context;
}
