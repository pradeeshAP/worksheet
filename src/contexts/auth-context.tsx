"use client";

import * as React from "react";
import type { Employee, Role } from "@/types";
import { EMPLOYEES, CURRENT_EMPLOYEE_ID, DEMO_EMPLOYEE_ID } from "@/data/employees";

const STORAGE_KEY = "asc.auth.v1";
/** Demo password accepted for every seeded account. */
export const DEMO_PASSWORD = "ascending123";

interface AuthState {
  user: Employee | null;
  isReady: boolean;
  login: (email: string, password: string, remember?: boolean) => { ok: boolean; error?: string };
  loginAs: (role: Role) => void;
  logout: () => void;
  updateUser: (patch: Partial<Employee>) => void;
}

const AuthContext = React.createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = React.useState<Employee | null>(null);
  const [isReady, setReady] = React.useState(false);

  React.useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const { id } = JSON.parse(raw) as { id: string };
        const found = EMPLOYEES.find((e) => e.id === id);
        if (found) setUser(found);
      }
    } catch {
      /* ignore */
    }
    setReady(true);
  }, []);

  const persist = React.useCallback((u: Employee | null) => {
    try {
      if (u) localStorage.setItem(STORAGE_KEY, JSON.stringify({ id: u.id }));
      else localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* ignore */
    }
  }, []);

  const login = React.useCallback(
    (email: string, password: string) => {
      const found = EMPLOYEES.find((e) => e.email.toLowerCase() === email.trim().toLowerCase());
      if (!found) return { ok: false, error: "No account found for that email address." };
      if (found.status === "inactive")
        return { ok: false, error: "This account has been deactivated. Contact your administrator." };
      if (password !== DEMO_PASSWORD)
        return { ok: false, error: "Incorrect password. Try the demo password." };
      setUser(found);
      persist(found);
      return { ok: true };
    },
    [persist]
  );

  const loginAs = React.useCallback(
    (role: Role) => {
      const id = role === "SUPER_ADMIN" ? CURRENT_EMPLOYEE_ID : DEMO_EMPLOYEE_ID;
      const found = EMPLOYEES.find((e) => e.id === id) ?? null;
      setUser(found);
      persist(found);
    },
    [persist]
  );

  const logout = React.useCallback(() => {
    setUser(null);
    persist(null);
  }, [persist]);

  const updateUser = React.useCallback((patch: Partial<Employee>) => {
    setUser((prev) => (prev ? { ...prev, ...patch } : prev));
  }, []);

  const value = React.useMemo<AuthState>(
    () => ({ user, isReady, login, loginAs, logout, updateUser }),
    [user, isReady, login, loginAs, logout, updateUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = React.useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
