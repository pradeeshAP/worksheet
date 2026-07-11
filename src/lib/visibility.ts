import type { Employee } from "@/types";

/**
 * Resolve the set of employee ids whose work updates `viewer` is allowed to see.
 * Always includes the viewer themselves. Super Admins see everyone.
 */
export function getViewableEmployeeIds(viewer: Employee, employees: Employee[]): Set<string> {
  const ids = new Set<string>([viewer.id]);

  if (viewer.role === "SUPER_ADMIN") {
    employees.forEach((e) => ids.add(e.id));
    return ids;
  }

  const v = viewer.workVisibility ?? { scope: "self", employeeIds: [] };

  switch (v.scope) {
    case "all":
      employees.forEach((e) => ids.add(e.id));
      break;
    case "custom":
      v.employeeIds.forEach((id) => ids.add(id));
      break;
    case "team": {
      // everyone in the reporting sub-tree rooted at the viewer
      const addReports = (managerId: string) => {
        employees
          .filter((e) => e.reportingManagerId === managerId)
          .forEach((e) => {
            if (!ids.has(e.id)) {
              ids.add(e.id);
              addReports(e.id);
            }
          });
      };
      addReports(viewer.id);
      break;
    }
    case "self":
    default:
      break;
  }

  return ids;
}

export function canViewOthers(viewer: Employee, employees: Employee[]): boolean {
  return getViewableEmployeeIds(viewer, employees).size > 1;
}

/** Human summary of a visibility configuration, used in admin UI. */
export function describeVisibility(viewer: Employee, employees: Employee[]): string {
  if (viewer.role === "SUPER_ADMIN") return "Full access — every employee";
  const v = viewer.workVisibility ?? { scope: "self", employeeIds: [] };
  switch (v.scope) {
    case "all":
      return "Everyone in the workspace";
    case "team": {
      const count = getViewableEmployeeIds(viewer, employees).size - 1;
      return count > 0 ? `Their reporting team (${count} ${count === 1 ? "person" : "people"})` : "Their reporting team";
    }
    case "custom":
      return `${v.employeeIds.length} selected ${v.employeeIds.length === 1 ? "teammate" : "teammates"}`;
    case "self":
    default:
      return "Only their own updates";
  }
}
