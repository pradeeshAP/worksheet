import type { VisibilityEmployee, VisibilityTeam } from "./domain-types";

/**
 * Every employee id `viewer` is allowed to see the work/records of.
 * SUPER_ADMIN sees everyone; otherwise driven by their own workVisibility
 * scope (self/team/custom/all), plus a blanket rule: whoever heads or leads
 * a Team sees every member of that team regardless of scope.
 */
export function getViewableEmployeeIds(
  viewer: VisibilityEmployee,
  employees: VisibilityEmployee[],
  teams: VisibilityTeam[]
): Set<string> {
  const result = new Set<string>([viewer.id]);

  if (viewer.role === "SUPER_ADMIN") {
    for (const e of employees) result.add(e.id);
    return result;
  }

  switch (viewer.workVisibility.scope) {
    case "all": {
      for (const e of employees) result.add(e.id);
      break;
    }
    case "team": {
      // Transitive walk down the reporting hierarchy: every employee whose
      // manager chain eventually leads back to the viewer, not just direct
      // reports — a skip-level manager sees their whole sub-tree.
      const reportsOf = new Map<string, string[]>();
      for (const e of employees) {
        if (!e.reportingManagerId) continue;
        const list = reportsOf.get(e.reportingManagerId) ?? [];
        list.push(e.id);
        reportsOf.set(e.reportingManagerId, list);
      }
      const queue = [...(reportsOf.get(viewer.id) ?? [])];
      while (queue.length > 0) {
        const id = queue.shift()!;
        if (result.has(id)) continue;
        result.add(id);
        queue.push(...(reportsOf.get(id) ?? []));
      }
      break;
    }
    case "custom": {
      for (const id of viewer.workVisibility.employeeIds) result.add(id);
      break;
    }
    case "self":
    default:
      break;
  }

  for (const team of teams) {
    if (team.headId === viewer.id || team.leadId === viewer.id) {
      for (const e of employees) {
        if (e.teamId === team.id) result.add(e.id);
      }
    }
  }

  return result;
}

/**
 * Can `viewer` act on `target`'s work (verify / request rework / review)?
 * Deliberately narrower than visibility: only a direct manager or the
 * target's team head/lead — not the full transitive reporting sub-tree —
 * since day-to-day review authority belongs to the person directly
 * responsible, not every skip-level manager who can merely see the work.
 */
export function canManageTeamWork(viewer: VisibilityEmployee, target: VisibilityEmployee | null, teams: VisibilityTeam[]): boolean {
  if (!target) return false;
  if (viewer.role === "SUPER_ADMIN") return true;
  if (target.reportingManagerId === viewer.id) return true;
  for (const team of teams) {
    if ((team.headId === viewer.id || team.leadId === viewer.id) && target.teamId === team.id) return true;
  }
  return false;
}
