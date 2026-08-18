import { getViewableEmployeeIds, canManageTeamWork } from "./visibility";
import type { VisibilityEmployee, VisibilityTeam } from "./domain-types";

function emp(overrides: Partial<VisibilityEmployee> & { id: string }): VisibilityEmployee {
  return {
    role: "EMPLOYEE",
    teamId: null,
    reportingManagerId: null,
    workVisibility: { scope: "self", employeeIds: [] },
    ...overrides,
  };
}

describe("getViewableEmployeeIds", () => {
  it("a SUPER_ADMIN sees every employee regardless of their own scope", () => {
    const admin = emp({ id: "admin", role: "SUPER_ADMIN" });
    const employees = [admin, emp({ id: "a" }), emp({ id: "b" })];
    const result = getViewableEmployeeIds(admin, employees, []);
    expect(result).toEqual(new Set(["admin", "a", "b"]));
  });

  it("'self' scope sees only themselves", () => {
    const viewer = emp({ id: "v", workVisibility: { scope: "self", employeeIds: [] } });
    const employees = [viewer, emp({ id: "other", reportingManagerId: "v" })];
    expect(getViewableEmployeeIds(viewer, employees, [])).toEqual(new Set(["v"]));
  });

  it("'team' scope walks the reporting hierarchy transitively, not just direct reports", () => {
    // sivan -> ramya -> pradeesh, nikesh (Sivan should see all three)
    const sivan = emp({ id: "sivan", workVisibility: { scope: "team", employeeIds: [] } });
    const ramya = emp({ id: "ramya", reportingManagerId: "sivan" });
    const pradeesh = emp({ id: "pradeesh", reportingManagerId: "ramya" });
    const nikesh = emp({ id: "nikesh", reportingManagerId: "ramya" });
    const employees = [sivan, ramya, pradeesh, nikesh];

    const result = getViewableEmployeeIds(sivan, employees, []);
    expect(result).toEqual(new Set(["sivan", "ramya", "pradeesh", "nikesh"]));
  });

  it("'team' scope does not include unrelated employees outside the sub-tree", () => {
    const sivan = emp({ id: "sivan", workVisibility: { scope: "team", employeeIds: [] } });
    const goldwin = emp({ id: "goldwin", reportingManagerId: "sivan" });
    const stranger = emp({ id: "stranger", reportingManagerId: null });
    const result = getViewableEmployeeIds(sivan, [sivan, goldwin, stranger], []);
    expect(result.has("stranger")).toBe(false);
  });

  it("'custom' scope sees exactly self plus the explicit list", () => {
    const viewer = emp({ id: "v", workVisibility: { scope: "custom", employeeIds: ["x", "y"] } });
    const result = getViewableEmployeeIds(viewer, [viewer, emp({ id: "x" }), emp({ id: "y" }), emp({ id: "z" })], []);
    expect(result).toEqual(new Set(["v", "x", "y"]));
  });

  it("'all' scope sees every employee", () => {
    const viewer = emp({ id: "v", workVisibility: { scope: "all", employeeIds: [] } });
    const result = getViewableEmployeeIds(viewer, [viewer, emp({ id: "a" }), emp({ id: "b" })], []);
    expect(result).toEqual(new Set(["v", "a", "b"]));
  });

  it("team head/lead see every member of their team regardless of their own scope", () => {
    const lead = emp({ id: "lead", workVisibility: { scope: "self", employeeIds: [] }, teamId: "t1" });
    const member = emp({ id: "member", teamId: "t1" });
    const outsider = emp({ id: "outsider", teamId: "t2" });
    const teams: VisibilityTeam[] = [{ id: "t1", headId: "lead", leadId: "lead" }];

    const result = getViewableEmployeeIds(lead, [lead, member, outsider], teams);
    expect(result).toEqual(new Set(["lead", "member"]));
  });
});

describe("canManageTeamWork", () => {
  it("returns false when there is no target", () => {
    expect(canManageTeamWork(emp({ id: "v" }), null, [])).toBe(false);
  });

  it("a SUPER_ADMIN can manage anyone", () => {
    const admin = emp({ id: "admin", role: "SUPER_ADMIN" });
    const target = emp({ id: "t" });
    expect(canManageTeamWork(admin, target, [])).toBe(true);
  });

  it("a direct manager can manage their report's work", () => {
    const manager = emp({ id: "m" });
    const report = emp({ id: "r", reportingManagerId: "m" });
    expect(canManageTeamWork(manager, report, [])).toBe(true);
  });

  it("a skip-level manager cannot manage a report two hops down", () => {
    const skipLevel = emp({ id: "sl" });
    const target = emp({ id: "t", reportingManagerId: "someone-else" });
    expect(canManageTeamWork(skipLevel, target, [])).toBe(false);
  });

  it("a team head/lead can manage any team member's work even without being their direct manager", () => {
    const lead = emp({ id: "lead" });
    const target = emp({ id: "t", teamId: "t1", reportingManagerId: "someone-else" });
    const teams: VisibilityTeam[] = [{ id: "t1", headId: "lead", leadId: "lead" }];
    expect(canManageTeamWork(lead, target, teams)).toBe(true);
  });

  it("a stranger with no relationship to the target cannot manage their work", () => {
    const stranger = emp({ id: "s" });
    const target = emp({ id: "t", reportingManagerId: "someone-else", teamId: "t1" });
    const teams: VisibilityTeam[] = [{ id: "t1", headId: "someone-else", leadId: "someone-else" }];
    expect(canManageTeamWork(stranger, target, teams)).toBe(false);
  });
});
