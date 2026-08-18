import { apiClient } from "./api-client";
import type {
  AppNotification,
  CalendarEvent,
  CompanySettings,
  Employee,
  Permissions,
  Remark,
  ReviewStatus,
  Task,
  Team,
  WorkComment,
  WorkUpdate,
  WorkVisibility,
} from "@/types";

/* --------------------------------- Auth ---------------------------------- */

export interface AuthenticatedUser {
  id: string;
  employeeId: string;
  email: string;
  name: string;
  role: Employee["role"];
  status: string;
  permissions: Permissions;
  workVisibility: WorkVisibility;
  teamId: string | null;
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

export const authApi = {
  login: (email: string, password: string) => apiClient.post<{ user: AuthenticatedUser }>("/auth/login", { email, password }),
  logout: () => apiClient.post<{ ok: boolean }>("/auth/logout"),
  me: () => apiClient.get<{ user: AuthenticatedUser }>("/auth/me"),
  changePassword: (currentPassword: string, newPassword: string, confirmNewPassword: string) =>
    apiClient.post<{ ok: boolean }>("/auth/change-password", { currentPassword, newPassword, confirmNewPassword }),
  listSessions: () => apiClient.get<Session[]>("/auth/sessions"),
  revokeSession: (id: string) => apiClient.delete<void>(`/auth/sessions/${id}`),
  forgotPassword: (email: string) => apiClient.post<{ ok: boolean }>("/auth/forgot-password", { email }),
  resetPassword: (token: string, password: string, confirmPassword: string) =>
    apiClient.post<{ ok: boolean }>("/auth/reset-password", { token, password, confirmPassword }),
};

export interface ActivationPreview {
  email: string;
  employeeId: string;
  name: string;
  designation?: string;
  department?: string;
}

export const activationApi = {
  preview: (token: string) => apiClient.get<ActivationPreview>(`/activation/${token}`),
  complete: (token: string, password: string, confirmPassword: string) =>
    apiClient.post<{ ok: boolean }>(`/activation/${token}/complete`, { password, confirmPassword }),
};

/* ------------------------------- Employees -------------------------------- */

export const employeesApi = {
  list: () => apiClient.get<Employee[]>("/employees"),
  get: (id: string) => apiClient.get<Employee>(`/employees/${id}`),
  create: (data: Record<string, unknown>) => apiClient.post<Employee>("/employees", data),
  update: (id: string, patch: Record<string, unknown>) => apiClient.patch<Employee>(`/employees/${id}`, patch),
  remove: (id: string) => apiClient.delete<void>(`/employees/${id}`),
  resendInvite: (id: string) => apiClient.post<{ ok: boolean }>(`/employees/${id}/resend-invite`),
  uploadAvatar: (id: string, file: File) => {
    const form = new FormData();
    form.append("file", file);
    return apiClient.postForm<Employee>(`/employees/${id}/avatar`, form);
  },
};

export interface BulkImportResult {
  created: number;
  skipped: number;
  errors: { row: number; reason: string }[];
}

/* ---------------------------------- Teams ---------------------------------- */

export const teamsApi = {
  list: () => apiClient.get<Team[]>("/teams"),
  get: (id: string) => apiClient.get<Team>(`/teams/${id}`),
};

/* ------------------------------ Work updates -------------------------------- */

export const workUpdatesApi = {
  list: (employeeId?: string) => apiClient.get<WorkUpdate[]>(`/work-updates${employeeId ? `?employeeId=${employeeId}` : ""}`),
  get: (id: string) => apiClient.get<WorkUpdate>(`/work-updates/${id}`),
  create: (data: Record<string, unknown>) => apiClient.post<WorkUpdate>("/work-updates", data),
  update: (id: string, patch: Record<string, unknown>) => apiClient.patch<WorkUpdate>(`/work-updates/${id}`, patch),
  remove: (id: string) => apiClient.delete<void>(`/work-updates/${id}`),
  addComment: (workId: string, body: string, parentId?: string | null) =>
    apiClient.post<WorkComment>(`/work-updates/${workId}/comments`, { body, parentId }),
  addRemark: (workId: string, type: "remark" | "rework", body: string) =>
    apiClient.post<{ work: WorkUpdate; remark: Remark }>(`/work-updates/${workId}/remarks`, { type, body }),
  resolveRemark: (workId: string, remarkId: string) => apiClient.patch<Remark>(`/work-updates/${workId}/remarks/${remarkId}`),
  verify: (workId: string) => apiClient.post<WorkUpdate>(`/work-updates/${workId}/verify`),
  review: (workId: string, status: ReviewStatus) => apiClient.post<WorkUpdate>(`/work-updates/${workId}/review`, { status }),
  uploadAttachment: (workId: string, file: File) => {
    const form = new FormData();
    form.append("file", file);
    return apiClient.postForm<{ id: string; name: string; size: number; type: string; createdAt: string }>(
      `/work-updates/${workId}/attachments`,
      form
    );
  },
  removeAttachment: (workId: string, attachmentId: string) => apiClient.delete<void>(`/work-updates/${workId}/attachments/${attachmentId}`),
  attachmentDownloadUrl: (workId: string, attachmentId: string) => `/work-updates/${workId}/attachments/${attachmentId}`,
  bulkImport: (file: File) => {
    const form = new FormData();
    form.append("file", file);
    return apiClient.postForm<BulkImportResult>("/work-updates/bulk-import", form);
  },
  importTemplateUrl: () => "/work-updates/import-template",
};

/* ---------------------------------- Events ---------------------------------- */

export const eventsApi = {
  list: () => apiClient.get<CalendarEvent[]>("/events"),
  get: (id: string) => apiClient.get<CalendarEvent>(`/events/${id}`),
  create: (data: Record<string, unknown>) => apiClient.post<CalendarEvent>("/events", data),
  update: (id: string, patch: Record<string, unknown>) => apiClient.patch<CalendarEvent>(`/events/${id}`, patch),
  remove: (id: string) => apiClient.delete<void>(`/events/${id}`),
};

/* ------------------------------ Notifications -------------------------------- */

export const notificationsApi = {
  list: () => apiClient.get<AppNotification[]>("/notifications"),
  markRead: (id: string) => apiClient.patch<AppNotification>(`/notifications/${id}/read`),
  markAllRead: () => apiClient.post<{ ok: boolean }>("/notifications/read-all"),
  remove: (id: string) => apiClient.delete<void>(`/notifications/${id}`),
};

/* -------------------------------- Activities ----------------------------------- */

export interface ActivityItemDto {
  id: string;
  actorId: string;
  action: string;
  target: string;
  createdAt: string;
  type: "work" | "comment" | "review" | "event" | "employee" | "auth";
}

export const activitiesApi = {
  list: () => apiClient.get<ActivityItemDto[]>("/activities"),
};

/* ------------------------------ Company Settings ----------------------------- */

export const companyApi = {
  get: () => apiClient.get<CompanySettings>("/company"),
  update: (patch: Record<string, unknown>) => apiClient.patch<CompanySettings>("/company", patch),
};

/* ----------------------------------- Tasks ----------------------------------- */

export const tasksApi = {
  list: () => apiClient.get<Task[]>("/tasks"),
  get: (id: string) => apiClient.get<Task>(`/tasks/${id}`),
  create: (data: Record<string, unknown>) => apiClient.post<Task>("/tasks", data),
  update: (id: string, patch: Record<string, unknown>) => apiClient.patch<Task>(`/tasks/${id}`, patch),
  remove: (id: string) => apiClient.delete<void>(`/tasks/${id}`),
  verify: (id: string) => apiClient.post<Task>(`/tasks/${id}/verify`),
  review: (id: string, status: ReviewStatus) => apiClient.post<Task>(`/tasks/${id}/review`, { status }),
  addComment: (taskId: string, body: string, parentId?: string | null) =>
    apiClient.post<WorkComment>(`/tasks/${taskId}/comments`, { body, parentId }),
  bulkImport: (file: File) => {
    const form = new FormData();
    form.append("file", file);
    return apiClient.postForm<BulkImportResult>("/tasks/bulk-import", form);
  },
  importTemplateUrl: () => "/tasks/import-template",
};
