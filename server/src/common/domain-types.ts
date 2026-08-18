export type Role = "SUPER_ADMIN" | "EMPLOYEE";

export interface Permissions {
  canViewOtherEmployees: boolean;
  canEditOwnWork: boolean;
  canDeleteOwnWork: boolean;
  canUploadAttachments: boolean;
  canComment: boolean;
  canManageEmployees: boolean;
  canReviewWork: boolean;
  canExportReports: boolean;
  /** Grants edit/verify/review rights over ALL tasks, not just ones this person assigned. */
  canManageAllTasks: boolean;
}

export interface PermissionEmployee {
  id: string;
  role: Role;
  permissions: Permissions;
}

export type WorkVisibilityScope = "self" | "team" | "custom" | "all";

export interface WorkVisibility {
  scope: WorkVisibilityScope;
  employeeIds: string[];
}

export interface VisibilityEmployee {
  id: string;
  role: Role;
  teamId: string | null;
  reportingManagerId: string | null;
  workVisibility: WorkVisibility;
}

export interface VisibilityTeam {
  id: string;
  headId: string;
  leadId: string;
}

export type EmployeeStatus = "active" | "inactive" | "on_leave" | "invited";
export type TeamRole = "head" | "lead" | "member";
export type TeamType = "frontend" | "backend" | "qa" | "design" | "devops" | "data" | "product";
export type WorkMode = "onsite" | "remote" | "hybrid";
export type EmploymentType = "full_time" | "part_time" | "contract" | "intern";

export type WorkStatus = "not_started" | "in_progress" | "blocked" | "completed";
export type QueueStatus = "backlog" | "todo" | "in_progress" | "in_review" | "done" | "on_hold";
export type ReviewStatus = "pending" | "approved" | "needs_changes" | "rejected" | "reviewed";
export type VerificationStatus = "not_submitted" | "pending" | "verified" | "rework";
export type RemarkType = "remark" | "rework";

export type EventCategory = "meeting" | "deadline" | "task" | "reminder" | "birthday" | "holiday" | "personal" | "company";
export type Recurrence = "none" | "daily" | "weekly" | "monthly";

export type NotificationType =
  | "meeting_reminder"
  | "review_request"
  | "comment_added"
  | "reply_added"
  | "deadline_reminder"
  | "event_reminder"
  | "approval"
  | "remark_added"
  | "rework_requested"
  | "work_verified"
  | "task_assigned"
  | "delayed_work"
  | "system";

export type ActivityType = "work" | "comment" | "review" | "event" | "employee" | "auth";
