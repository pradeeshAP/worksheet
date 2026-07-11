"use client";

import { useAuth } from "@/contexts/auth-context";
import type { Permissions } from "@/types";

export function usePermissions() {
  const { user } = useAuth();
  const isSuperAdmin = user?.role === "SUPER_ADMIN";

  const can = (perm: keyof Permissions): boolean => {
    if (!user) return false;
    if (isSuperAdmin) return true;
    return !!user.permissions[perm];
  };

  return { isSuperAdmin, can, permissions: user?.permissions };
}
