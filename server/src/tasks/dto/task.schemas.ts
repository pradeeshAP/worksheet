import { z } from "zod";
import { workStatusSchema, queueStatusSchema, reviewStatusSchema } from "../../work-updates/dto/work-update.schemas";

export const verificationStatusSchema = z.enum(["not_submitted", "pending", "verified", "rework"]);

export const taskPrioritySchema = z.enum(["low", "medium", "high"]);

// No `.default()` here — see work-update.schemas.ts's identical comment.
// A `.partial()` built from a schema with defaults would silently refill
// any field a PATCH simply omitted.
const baseTaskFields = {
  assigneeId: z.string().min(1, "Assignee is required"),
  project: z.string().min(1),
  section: z.string().min(1),
  module: z.string().min(1),
  feature: z.string().min(1),
  featureName: z.string().min(1, "Feature name is required"),
  startDate: z.string().min(1),
  dueDate: z.string().min(1),
  endDate: z.string().nullable().optional(),
  status: workStatusSchema,
  queueStatus: queueStatusSchema,
  priority: taskPrioritySchema,
  remarks: z.string(),
  blockers: z.string(),
};

export const createTaskSchema = z.object({
  ...baseTaskFields,
  status: workStatusSchema.default("not_started"),
  queueStatus: queueStatusSchema.default("backlog"),
  priority: taskPrioritySchema.default("medium"),
  remarks: z.string().default(""),
  blockers: z.string().default(""),
});
export type CreateTaskDto = z.infer<typeof createTaskSchema>;

// `verificationStatus` is update-only (never set at create time), so it's added
// here rather than in `baseTaskFields` — putting it in the base would make it a
// required field on create.
export const updateTaskSchema = z
  .object({ ...baseTaskFields, verificationStatus: verificationStatusSchema })
  .partial();
export type UpdateTaskDto = z.infer<typeof updateTaskSchema>;

/** The narrower set of fields an assignee (not the assigner) may change on their own task.
 * `verificationStatus` is included so an assignee can submit for review from the drawer, but
 * the service guards the value — an assignee may only move it to "pending", never "verified". */
export const ASSIGNEE_EDITABLE_TASK_FIELDS = new Set<keyof UpdateTaskDto>([
  "status",
  "queueStatus",
  "endDate",
  "remarks",
  "blockers",
  "verificationStatus",
]);

export const setTaskReviewStatusSchema = z.object({ status: reviewStatusSchema });
export type SetTaskReviewStatusDto = z.infer<typeof setTaskReviewStatusSchema>;

export const addTaskCommentSchema = z.object({
  body: z.string().min(1, "Comment can't be empty"),
  parentId: z.string().nullable().optional(),
  mentions: z.array(z.string()).optional(),
});
export type AddTaskCommentDto = z.infer<typeof addTaskCommentSchema>;
