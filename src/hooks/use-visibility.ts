"use client";

import * as React from "react";
import { useAuth } from "@/contexts/auth-context";
import { useApp } from "@/contexts/app-context";
import { getViewableEmployeeIds } from "@/lib/visibility";

/**
 * Which employees' work updates the current user may view, based on their
 * `workVisibility` scope (self / team / custom / all) or Super Admin role.
 */
export function useVisibility() {
  const { user } = useAuth();
  const { employees } = useApp();

  const viewableIds = React.useMemo(
    () => (user ? getViewableEmployeeIds(user, employees) : new Set<string>()),
    [user, employees]
  );

  return {
    viewableIds,
    canViewOthers: viewableIds.size > 1,
    viewableEmployees: employees.filter((e) => viewableIds.has(e.id)),
  };
}
