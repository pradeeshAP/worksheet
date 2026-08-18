import { can } from "./permissions";
import type { Permissions, PermissionEmployee } from "./domain-types";

const basePermissions: Permissions = {
  canViewOtherEmployees: false,
  canEditOwnWork: true,
  canDeleteOwnWork: false,
  canUploadAttachments: true,
  canComment: true,
  canManageEmployees: false,
  canReviewWork: false,
  canManageAllTasks: false,
  canExportReports: false,
};

describe("can", () => {
  it("returns false for a null/undefined employee", () => {
    expect(can(null, "canManageEmployees")).toBe(false);
    expect(can(undefined, "canManageEmployees")).toBe(false);
  });

  it("Super Admins bypass every permission check", () => {
    const admin: PermissionEmployee = { id: "e1", role: "SUPER_ADMIN", permissions: basePermissions };
    expect(can(admin, "canManageEmployees")).toBe(true);
    expect(can(admin, "canDeleteOwnWork")).toBe(true);
  });

  it("regular employees are gated by their own permissions map", () => {
    const employee: PermissionEmployee = { id: "e2", role: "EMPLOYEE", permissions: basePermissions };
    expect(can(employee, "canManageEmployees")).toBe(false);
    expect(can(employee, "canComment")).toBe(true);
  });
});
