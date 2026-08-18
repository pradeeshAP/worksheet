import { z } from "zod";

export const roleSchema = z.enum(["SUPER_ADMIN", "EMPLOYEE"]);

export const permissionsSchema = z.object({
  canViewOtherEmployees: z.boolean(),
  canEditOwnWork: z.boolean(),
  canDeleteOwnWork: z.boolean(),
  canUploadAttachments: z.boolean(),
  canComment: z.boolean(),
  canManageEmployees: z.boolean(),
  canReviewWork: z.boolean(),
  canExportReports: z.boolean(),
  // Newer flag — `.default(false)` so employee rows whose permissions JSON
  // predates this key still validate (they simply lack the delegated access).
  canManageAllTasks: z.boolean().default(false),
});

export const workVisibilitySchema = z.object({
  scope: z.enum(["self", "team", "custom", "all"]),
  employeeIds: z.array(z.string()),
});

export const emergencyContactSchema = z.object({
  name: z.string(),
  relation: z.string(),
  phone: z.string(),
});

export const employeeStatusSchema = z.enum(["active", "inactive", "on_leave", "invited"]);
export const teamRoleSchema = z.enum(["head", "lead", "member"]);
export const teamTypeSchema = z.enum(["frontend", "backend", "qa", "design", "devops", "data", "product"]);
export const workModeSchema = z.enum(["onsite", "remote", "hybrid"]);
export const employmentTypeSchema = z.enum(["full_time", "part_time", "contract", "intern"]);
