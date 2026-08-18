import type { PermissionEmployee, Permissions } from "./domain-types";

/** Central permission check: SUPER_ADMIN always passes, everyone else is gated by their own map. */
export function can(employee: PermissionEmployee | null | undefined, permission: keyof Permissions): boolean {
  if (!employee) return false;
  if (employee.role === "SUPER_ADMIN") return true;
  return employee.permissions[permission];
}
