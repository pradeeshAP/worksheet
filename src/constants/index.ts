import type { EventCategory, Permissions, QueueStatus, ReviewStatus, VerificationStatus, WorkStatus } from "@/types";

export const COMPANY = {
  name: "ASCENDING SOFTWARES",
  product: "Daily Work Management System",
  shortName: "Ascending",
  tagline: "Elevating engineering, every single day.",
  timezone: "Asia/Kolkata",
};

export const DEPARTMENTS = [
  "Engineering",
  "Product",
  "Design",
  "Quality Assurance",
  "DevOps",
  "Data & Analytics",
  "Human Resources",
  "Sales",
  "Marketing",
  "Customer Success",
] as const;

export const DESIGNATIONS = [
  "Intern",
  "Associate Engineer",
  "Software Engineer",
  "Senior Software Engineer",
  "Lead Engineer",
  "Engineering Manager",
  "Product Manager",
  "Product Designer",
  "QA Engineer",
  "DevOps Engineer",
  "Data Analyst",
  "HR Specialist",
  "Account Executive",
  "Director",
  "VP Engineering",
] as const;

export const LOCATIONS = ["Bengaluru", "Hyderabad", "Pune", "Chennai", "Remote"] as const;

export const PERMISSION_META: {
  key: keyof Permissions;
  label: string;
  description: string;
}[] = [
  { key: "canViewOtherEmployees", label: "View Other Employees", description: "Access the directory and other members' profiles." },
  { key: "canEditOwnWork", label: "Edit Own Work", description: "Modify their own submitted daily updates." },
  { key: "canDeleteOwnWork", label: "Delete Own Work", description: "Remove their own daily work entries." },
  { key: "canUploadAttachments", label: "Upload Attachments", description: "Attach files to work updates and events." },
  { key: "canComment", label: "Comment", description: "Comment and reply on work update threads." },
  { key: "canManageEmployees", label: "Manage Employees", description: "Create, edit and deactivate employee records." },
  { key: "canReviewWork", label: "Review Work", description: "Approve, reject or request changes on updates." },
  { key: "canManageAllTasks", label: "Manage All Tasks", description: "Edit, verify and review any task, not just ones they assigned." },
  { key: "canExportReports", label: "Export Reports", description: "Download reports and analytics as files." },
];

export const EMPLOYEE_DEFAULT_PERMISSIONS: Permissions = {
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

export const SUPER_ADMIN_PERMISSIONS: Permissions = {
  canViewOtherEmployees: true,
  canEditOwnWork: true,
  canDeleteOwnWork: true,
  canUploadAttachments: true,
  canComment: true,
  canManageEmployees: true,
  canReviewWork: true,
  canManageAllTasks: true,
  canExportReports: true,
};

export const QUEUE_STATUS_META: Record<QueueStatus, { label: string; badge: string }> = {
  backlog: { label: "Backlog", badge: "muted" },
  todo: { label: "To Do", badge: "info" },
  in_progress: { label: "In Progress", badge: "info" },
  in_review: { label: "In Review", badge: "warning" },
  done: { label: "Done", badge: "success" },
  on_hold: { label: "On Hold", badge: "destructive" },
};

export const VERIFICATION_STATUS_META: Record<VerificationStatus, { label: string; badge: string; dot: string }> = {
  not_submitted: { label: "Not Submitted", badge: "muted", dot: "bg-muted-foreground" },
  pending: { label: "Pending Verification", badge: "warning", dot: "bg-warning" },
  verified: { label: "Verified", badge: "success", dot: "bg-success" },
  rework: { label: "Needs Rework", badge: "destructive", dot: "bg-destructive" },
};

export const WORK_STATUS_META: Record<WorkStatus, { label: string; badge: string }> = {
  not_started: { label: "Not Started", badge: "muted" },
  in_progress: { label: "In Progress", badge: "info" },
  blocked: { label: "Blocked", badge: "destructive" },
  completed: { label: "Completed", badge: "success" },
};

export const REVIEW_STATUS_META: Record<ReviewStatus, { label: string; badge: string }> = {
  pending: { label: "Pending Review", badge: "warning" },
  approved: { label: "Approved", badge: "success" },
  needs_changes: { label: "Needs Changes", badge: "warning" },
  rejected: { label: "Rejected", badge: "destructive" },
  reviewed: { label: "Reviewed", badge: "info" },
};

export const EVENT_CATEGORY_META: Record<
  EventCategory,
  { label: string; color: string; hex: string }
> = {
  meeting: { label: "Meeting", color: "text-violet-500", hex: "#7c5cff" },
  deadline: { label: "Deadline", color: "text-rose-500", hex: "#f43f5e" },
  task: { label: "Task", color: "text-sky-500", hex: "#0ea5e9" },
  reminder: { label: "Reminder", color: "text-amber-500", hex: "#f59e0b" },
  birthday: { label: "Birthday", color: "text-pink-500", hex: "#ec4899" },
  holiday: { label: "Holiday", color: "text-emerald-500", hex: "#10b981" },
  personal: { label: "Personal", color: "text-teal-500", hex: "#14b8a6" },
  company: { label: "Company", color: "text-indigo-500", hex: "#6366f1" },
};
