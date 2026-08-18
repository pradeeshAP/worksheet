import { z } from "zod";

export const workStatusSchema = z.enum(["not_started", "in_progress", "blocked", "completed"]);
export const queueStatusSchema = z.enum(["backlog", "todo", "in_progress", "in_review", "done", "on_hold"]);
export const reviewStatusSchema = z.enum(["pending", "approved", "needs_changes", "rejected", "reviewed"]);
export const remarkTypeSchema = z.enum(["remark", "rework"]);

// No `.default()` here on purpose — see create-employee.dto.ts's identical
// comment. A `.partial()` built from a schema with defaults would silently
// refill any field the caller simply didn't include in a PATCH (e.g.
// updating just `description` would reset `status` to "not_started" and
// `isDraft` to false), because zod's ZodDefault intercepts `undefined`
// before `.partial()`'s optionality applies. Defaults only belong on the
// create schema below, which extends this one.
const baseWorkUpdateFields = {
  date: z.string().min(1),
  project: z.string().min(1),
  teamId: z.string().min(1),
  section: z.string().min(1),
  module: z.string().min(1),
  feature: z.string().min(1),
  task: z.string().min(1),
  description: z.string(),
  assignorId: z.string().nullable().optional(),
  startDate: z.string().min(1),
  dueDate: z.string().min(1),
  endDate: z.string().nullable().optional(),
  status: workStatusSchema,
  queueStatus: queueStatusSchema,
  issues: z.string(),
  blockers: z.string(),
  solutions: z.string(),
  achievements: z.string(),
  tomorrowPlan: z.string(),
  isDraft: z.boolean(),
};

export const createWorkUpdateSchema = z.object({
  ...baseWorkUpdateFields,
  // Only honoured for a caller with elevated privileges (see WorkUpdatesService.create);
  // everyone else's work updates are always attributed to themselves regardless of this field.
  employeeId: z.string().optional(),
  description: z.string().default(""),
  status: workStatusSchema.default("not_started"),
  queueStatus: queueStatusSchema.default("backlog"),
  issues: z.string().default(""),
  blockers: z.string().default(""),
  solutions: z.string().default(""),
  achievements: z.string().default(""),
  tomorrowPlan: z.string().default(""),
  isDraft: z.boolean().default(false),
});
export type CreateWorkUpdateDto = z.infer<typeof createWorkUpdateSchema>;

export const updateWorkUpdateSchema = z.object(baseWorkUpdateFields).partial();
export type UpdateWorkUpdateDto = z.infer<typeof updateWorkUpdateSchema>;

export const addCommentSchema = z.object({
  body: z.string().min(1, "Comment can't be empty"),
  parentId: z.string().nullable().optional(),
  mentions: z.array(z.string()).optional(),
});
export type AddCommentDto = z.infer<typeof addCommentSchema>;

export const addRemarkSchema = z.object({
  type: remarkTypeSchema,
  body: z.string().min(1, "Remark can't be empty"),
});
export type AddRemarkDto = z.infer<typeof addRemarkSchema>;

export const setReviewStatusSchema = z.object({ status: reviewStatusSchema });
export type SetReviewStatusDto = z.infer<typeof setReviewStatusSchema>;
