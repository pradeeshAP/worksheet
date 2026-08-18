import { z } from "zod";
import {
  emergencyContactSchema,
  employeeStatusSchema,
  employmentTypeSchema,
  permissionsSchema,
  roleSchema,
  teamRoleSchema,
  workModeSchema,
  workVisibilitySchema,
} from "../../common/domain-schemas";

/**
 * No `.default()` on anything here — this shape is reused by both create
 * (where omitted-but-defaulted fields are fine) and update (where a
 * `.partial()` of a schema with defaults is a trap: zod's ZodDefault
 * intercepts `undefined` *before* `.partial()`'s optionality ever sees it,
 * so an update payload that simply omits `role` would silently get
 * `role: "EMPLOYEE"` filled in and overwrite whatever the employee's real
 * role was — caught live while testing self-profile-edits, not by
 * inspection. Keeping this base free of defaults is what makes
 * updateEmployeeSchema safe to build from it below.
 */
const baseEmployeeFields = {
  employeeId: z.string().min(1, "Employee ID is required"),
  name: z.string().min(1, "Name is required"),
  email: z.string().email("Enter a valid email address"),
  // Deliberately not required: real employees can be created before their
  // personal details (phone) are collected — blocking every future edit
  // until it's backfilled would make the form unusable. Same for location.
  phone: z.string(),
  avatar: z.string().nullable().optional(),
  department: z.string().min(1),
  designation: z.string().min(1),
  role: roleSchema,
  joiningDate: z.string().min(1, "Joining date is required"),
  reportingManagerId: z.string().nullable().optional(),
  location: z.string(),
  permissions: permissionsSchema,
  workVisibility: workVisibilitySchema,
  teamId: z.string().nullable().optional(),
  teamRole: teamRoleSchema.nullable().optional(),

  // Optional extended profile fields — `.nullable()` because a real DB row
  // (and therefore the edit form's spread payload) legitimately carries
  // `null` here whenever the field hasn't been filled in yet, not just
  // `undefined`; zod's `.optional()` alone only widens to `T | undefined`
  // and rejects an explicit `null`. Found live: editing any freshly-seeded
  // employee 400'd on every one of these fields at once.
  bio: z.string().nullable().optional(),
  skills: z.array(z.string()).optional(),
  dateOfBirth: z.string().nullable().optional(),
  gender: z.string().nullable().optional(),
  bloodGroup: z.string().nullable().optional(),
  maritalStatus: z.string().nullable().optional(),
  address: z.string().nullable().optional(),
  emergencyContact: emergencyContactSchema.nullable().optional(),
  workMode: workModeSchema.nullable().optional(),
  employmentType: employmentTypeSchema.nullable().optional(),
  shift: z.string().nullable().optional(),
  experienceYears: z.number().int().nonnegative().nullable().optional(),
  github: z.string().nullable().optional(),
  linkedin: z.string().nullable().optional(),
  website: z.string().nullable().optional(),
  notificationPreferences: z.record(z.string(), z.boolean()).nullable().optional(),

  status: employeeStatusSchema.optional(),
};

export const createEmployeeSchema = z.object({
  ...baseEmployeeFields,
  role: roleSchema.default("EMPLOYEE"),
  /** When true (default), the employee is created as `invited` and sent an activation link. */
  sendInvite: z.boolean().default(true),
  // status is inherited from baseEmployeeFields (optional, no default) —
  // only honoured when sendInvite is false; see EmployeesService.create.
});

export type CreateEmployeeDto = z.infer<typeof createEmployeeSchema>;

/** The defaults-free base, exported so update-employee.dto.ts can `.partial()` it safely. */
export const baseEmployeeSchema = z.object(baseEmployeeFields);
