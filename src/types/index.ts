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
  /** Grants edit/verify/review rights over ALL tasks, not just ones this person assigned. */
  canManageAllTasks: boolean;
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

export type TeamRole = "head" | "lead" | "member";
export type WorkMode = "onsite" | "remote" | "hybrid";
export type EmploymentType = "full_time" | "part_time" | "contract" | "intern";

export interface EmergencyContact {
  name: string;
  relation: string;
  phone: string;
}

export interface Employee {
  id: string;
  employeeId: string; // ASC-0001
  name: string;
  email: string;
  phone: string;
  avatar?: string | null;
  department: string;
  designation: string;
  role: Role;
  joiningDate: string; // ISO date
  reportingManagerId: string | null;
  status: EmployeeStatus;
  location: string;
  permissions: Permissions;
  workVisibility: WorkVisibility;
  passwordLastReset?: string | null;
  teamId?: string | null;
  teamRole?: TeamRole | null;
  bio?: string | null;
  skills?: string[];
  dateOfBirth?: string | null;
  gender?: string | null;
  bloodGroup?: string | null;
  maritalStatus?: string | null;
  address?: string | null;
  emergencyContact?: EmergencyContact | null;
  workMode?: WorkMode | null;
  employmentType?: EmploymentType | null;
  shift?: string | null;
  experienceYears?: number | null;
  github?: string | null;
  linkedin?: string | null;
  website?: string | null;
  notificationPreferences?: Record<string, boolean> | null;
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

export type WorkStatus = "not_started" | "in_progress" | "blocked" | "completed";
export type QueueStatus = "backlog" | "todo" | "in_progress" | "in_review" | "done" | "on_hold";
export type ReviewStatus = "pending" | "approved" | "needs_changes" | "rejected" | "reviewed";
export type VerificationStatus = "not_submitted" | "pending" | "verified" | "rework";
export type RemarkType = "remark" | "rework";
export type TaskPriority = "low" | "medium" | "high";

/**
 * A Task is assigned top-down (CTO/lead -> employee), distinct from
 * WorkUpdate's self-attributed daily logging — a completely separate
 * record type, not a variant of it.
 */
export interface TaskParticipant {
  id: string;
  name: string;
  designation: string;
  avatar: string | null;
}

export interface Task {
  id: string;
  assignedById: string;
  assigneeId: string;
  /** Embedded regardless of the viewer's employee-directory visibility scope, so a task's
   * participants are always nameable to each other even when the general roster hides them. */
  assignee?: TaskParticipant;
  assignedBy?: TaskParticipant;
  verifier?: TaskParticipant | null;
  project: string;
  section: string;
  module: string;
  feature: string;
  featureName: string;
  startDate: string; // ISO date
  dueDate: string; // ISO date
  endDate: string | null;
  status: WorkStatus;
  queueStatus: QueueStatus;
  priority: TaskPriority;
  reviewStatus: ReviewStatus;
  verificationStatus: VerificationStatus;
  verifiedById: string | null;
  verifiedAt: string | null;
  remarks: string;
  blockers: string;
  comments: WorkComment[];
  createdAt: string;
  updatedAt: string;
}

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

export interface Remark {
  id: string;
  authorId: string;
  type: RemarkType;
  body: string;
  createdAt: string;
  resolved: boolean;
  resolvedAt: string | null;
}

export interface WorkUpdate {
  id: string;
  employeeId: string;
  date: string; // ISO date (one per day)
  project: string;
  teamId: string;
  section: string;
  module: string;
  feature: string;
  task: string;
  description: string;
  assignorId: string | null;
  startDate: string;
  dueDate: string;
  endDate: string | null;
  status: WorkStatus;
  queueStatus: QueueStatus;
  issues: string;
  blockers: string;
  solutions: string;
  achievements: string;
  tomorrowPlan: string;
  attachments: Attachment[];
  reviewStatus: ReviewStatus;
  verificationStatus: VerificationStatus;
  verifiedById: string | null;
  verifiedAt: string | null;
  isDraft: boolean;
  submittedAt: string | null;
  comments: WorkComment[];
  remarks: Remark[];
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
  | "remark_added"
  | "rework_requested"
  | "work_verified"
  | "task_assigned"
  | "delayed_work"
  | "system";

export interface AppNotification {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  createdAt: string;
  read: boolean;
  actorId?: string | null;
  recipientId?: string | null;
  href?: string;
}

export type TeamType = "frontend" | "backend" | "qa" | "design" | "devops" | "data" | "product";

export interface Team {
  id: string;
  name: string;
  code: string;
  type: TeamType;
  color: string;
  description: string;
  focus: string;
  headId: string;
  leadId: string;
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

/* ------------------------------ Company Settings --------------------------- */

export interface CompanySettings {
  id: string;
  name: string;
  legalName: string | null;
  tagline: string | null;
  product: string | null;
  industry: string | null;
  website: string | null;
  supportEmail: string | null;
  supportPhone: string | null;
  addressLine: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  postalCode: string | null;
  timezone: string;
  foundedYear: number | null;
  taxId: string | null;
  logoUrl: string | null;
  companySize: string | null;
  workingHours: string | null;
  linkedin: string | null;
  twitter: string | null;
  updatedAt: string;
}
