"use client";

import * as React from "react";
import type { Employee } from "@/types";
import { authApi, type AuthenticatedUser } from "@/services/api";
import { apiClient, ApiError } from "@/services/api-client";

function toEmployee(user: AuthenticatedUser): Employee {
  return {
    id: user.id,
    employeeId: user.employeeId,
    name: user.name,
    email: user.email,
    phone: "",
    department: "",
    designation: "",
    role: user.role,
    joiningDate: "",
    reportingManagerId: null,
    status: user.status as Employee["status"],
    location: "",
    permissions: user.permissions,
    workVisibility: user.workVisibility,
    teamId: user.teamId,
  };
}

interface AuthState {
  user: Employee | null;
  isReady: boolean;
  login: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  logout: () => Promise<void>;
  /** Re-fetches the full employee record (auth/me only returns the JWT-carried subset). */
  refreshUser: () => Promise<void>;
  updateUser: (patch: Partial<Employee>) => void;
}

const AuthContext = React.createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = React.useState<Employee | null>(null);
  const [isReady, setReady] = React.useState(false);

  React.useEffect(() => {
    let cancelled = false;
    authApi
      .me()
      .then(({ user: authedUser }) => {
        if (!cancelled) setUser(toEmployee(authedUser));
      })
      .catch(() => {
        /* not logged in — normal on first load */
      })
      .finally(() => {
        if (!cancelled) setReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const login = React.useCallback(async (email: string, password: string) => {
    try {
      const { user: authedUser } = await authApi.login(email, password);
      // The CSRF token cached for the pre-login (anonymous) session no longer matches the
      // access token cookie login() just set, so the next mutating call would fail CSRF
      // validation until this is cleared — found live via "invalid csrf token" on save.
      apiClient.resetCsrfCache();
      setUser(toEmployee(authedUser));
      return { ok: true };
    } catch (err) {
      const message = err instanceof ApiError ? err.message : "Something went wrong. Try again.";
      return { ok: false, error: message };
    }
  }, []);

  const logout = React.useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      apiClient.resetCsrfCache();
      setUser(null);
    }
  }, []);

  const refreshUser = React.useCallback(async () => {
    const { user: authedUser } = await authApi.me();
    setUser(toEmployee(authedUser));
  }, []);

  const updateUser = React.useCallback((patch: Partial<Employee>) => {
    setUser((prev) => (prev ? { ...prev, ...patch } : prev));
  }, []);

  const value = React.useMemo<AuthState>(
    () => ({ user, isReady, login, logout, refreshUser, updateUser }),
    [user, isReady, login, logout, refreshUser, updateUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = React.useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
