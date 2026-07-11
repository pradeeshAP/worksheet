/* ============================================================================
 * ASCENDING SOFTWARES — Domain Types
 * ========================================================================== */

export type Role = "SUPER_ADMIN" | "EMPLOYEE";

export type EmployeeStatus = "active" | "inactive" | "on_leave" | "invited";

export interface Permissions {
  canViewOtherEmployees: boolean;
  canEditOwnWork: boolean;
  canDeleteOwnWork: boolean;
  canUploadAttachments: boolean;
  canComment: boolean;
  canManageEmployees: boolean;
  canReviewWork: boolean;
  canExportReports: boolean;
}

/**
 * Controls which employees' work updates this person may view.
 * - self   → only their own updates
 * - team   → everyone in their reporting sub-tree (direct + indirect reports)
 * - custom → an explicit list of employee ids granted by an admin
 * - all    → every employee in the workspace
 */
export type WorkVisibilityScope = "self" | "team" | "custom" | "all";

export interface WorkVisibility {
  scope: WorkVisibilityScope;
  employeeIds: string[]; // used when scope === "custom"
}

export interface Employee {
  id: string;
  employeeId: string; // ASC-0001
  name: string;
  email: string;
  phone: string;
  avatar?: string;
  department: string;
  designation: string;
  role: Role;
  joiningDate: string; // ISO date
  reportingManagerId: string | null;
  status: EmployeeStatus;
  location: string;
  permissions: Permissions;
  workVisibility: WorkVisibility;
  passwordLastReset?: string;
}

/* --------------------------------- Attendance ---------------------------- */

export interface BreakEntry {
  id: string;
  start: string; // ISO datetime
  end: string | null; // null while on break
}

export interface AttendanceRecord {
  id: string;
  employeeId: string;
  date: string; // YYYY-MM-DD
  clockIn: string | null; // ISO datetime
  clockOut: string | null; // ISO datetime
  breaks: BreakEntry[];
}

export type AttendanceState = "not_clocked_in" | "working" | "on_break" | "clocked_out";

export type Priority = "low" | "medium" | "high" | "critical";
export type WorkStatus = "not_started" | "in_progress" | "blocked" | "completed";
export type ReviewStatus = "pending" | "approved" | "needs_changes" | "rejected" | "reviewed";

export interface Attachment {
  id: string;
  name: string;
  size: number; // bytes
  type: string; // mime-ish label
}

export interface WorkComment {
  id: string;
  authorId: string;
  body: string;
  createdAt: string; // ISO
  parentId: string | null;
  mentions?: string[]; // employee ids
}

export interface WorkUpdate {
  id: string;
  employeeId: string;
  date: string; // ISO date (one per day)
  startTime: string; // "09:30"
  endTime: string; // "18:00"
  hoursWorked: number;
  project: string;
  module: string;
  task: string;
  description: string;
  priority: Priority;
  status: WorkStatus;
  completion: number; // 0-100
  issues: string;
  blockers: string;
  solutions: string;
  achievements: string;
  tomorrowPlan: string;
  attachments: Attachment[];
  reviewStatus: ReviewStatus;
  isDraft: boolean;
  submittedAt: string | null;
  comments: WorkComment[];
}

export type EventCategory =
  | "meeting"
  | "deadline"
  | "task"
  | "reminder"
  | "birthday"
  | "holiday"
  | "personal"
  | "company";

export interface CalendarEvent {
  id: string;
  title: string;
  category: EventCategory;
  start: string; // ISO datetime or date
  end: string; // ISO datetime or date
  allDay: boolean;
  location?: string;
  description?: string;
  attendees?: string[]; // employee ids
  ownerId: string;
  reminderMinutes?: number;
  recurrence?: "none" | "daily" | "weekly" | "monthly";
}

export type NotificationType =
  | "meeting_reminder"
  | "review_request"
  | "comment_added"
  | "reply_added"
  | "deadline_reminder"
  | "event_reminder"
  | "approval"
  | "system";

export interface AppNotification {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  createdAt: string;
  read: boolean;
  actorId?: string;
  href?: string;
}

export interface Project {
  id: string;
  name: string;
  code: string;
  color: string;
  lead: string; // employee id
  status: "active" | "on_hold" | "completed";
  progress: number;
  modules: string[];
}

export interface Session {
  id: string;
  device: string;
  browser: string;
  location: string;
  ip: string;
  lastActive: string;
  current: boolean;
}

export interface ActivityItem {
  id: string;
  actorId: string;
  action: string;
  target: string;
  createdAt: string;
  type: "work" | "comment" | "review" | "event" | "employee" | "auth";
}
