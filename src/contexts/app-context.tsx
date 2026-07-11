"use client";

import * as React from "react";
import type {
  ActivityItem,
  AppNotification,
  AttendanceRecord,
  BreakEntry,
  CalendarEvent,
  Employee,
  Project,
  WorkComment,
  WorkUpdate,
} from "@/types";
import { EMPLOYEES } from "@/data/employees";
import { PROJECTS } from "@/data/projects";
import { ACTIVITIES, ATTENDANCE, EVENTS, NOTIFICATIONS, WORK_UPDATES } from "@/data/seed";
import { todayISO, uid } from "@/lib/utils";
import { useAuth } from "./auth-context";

interface AppState {
  employees: Employee[];
  projects: Project[];
  workUpdates: WorkUpdate[];
  events: CalendarEvent[];
  notifications: AppNotification[];
  activities: ActivityItem[];
  attendance: AttendanceRecord[];

  // lookups
  getEmployee: (id: string) => Employee | undefined;
  getProjectByName: (name: string) => Project | undefined;
  getAttendance: (employeeId: string, date?: string) => AttendanceRecord | undefined;

  // attendance
  clockIn: (employeeId: string) => void;
  clockOut: (employeeId: string) => void;
  startBreak: (employeeId: string) => void;
  endBreak: (employeeId: string) => void;

  // employees
  addEmployee: (e: Omit<Employee, "id">) => Employee;
  updateEmployee: (id: string, patch: Partial<Employee>) => void;
  deleteEmployee: (id: string) => void;
  setEmployeeStatus: (id: string, status: Employee["status"]) => void;

  // work updates
  addWorkUpdate: (w: Omit<WorkUpdate, "id">) => WorkUpdate;
  updateWorkUpdate: (id: string, patch: Partial<WorkUpdate>) => void;
  deleteWorkUpdate: (id: string) => void;
  addComment: (workId: string, authorId: string, body: string, parentId?: string | null) => void;
  setReviewStatus: (workId: string, status: WorkUpdate["reviewStatus"]) => void;

  // events
  addEvent: (e: Omit<CalendarEvent, "id">) => CalendarEvent;
  updateEvent: (id: string, patch: Partial<CalendarEvent>) => void;
  deleteEvent: (id: string) => void;

  // notifications
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  deleteNotification: (id: string) => void;
}

const AppContext = React.createContext<AppState | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [employees, setEmployees] = React.useState<Employee[]>(EMPLOYEES);
  const [projects] = React.useState<Project[]>(PROJECTS);
  const [workUpdates, setWorkUpdates] = React.useState<WorkUpdate[]>(WORK_UPDATES);
  const [events, setEvents] = React.useState<CalendarEvent[]>(EVENTS);
  const [notifications, setNotifications] = React.useState<AppNotification[]>(NOTIFICATIONS);
  const [activities, setActivities] = React.useState<ActivityItem[]>(ACTIVITIES);
  const [attendance, setAttendance] = React.useState<AttendanceRecord[]>(ATTENDANCE);

  const logActivity = React.useCallback(
    (action: string, target: string, type: ActivityItem["type"]) => {
      if (!user) return;
      setActivities((prev) => [
        { id: uid("act"), actorId: user.id, action, target, createdAt: new Date().toISOString(), type },
        ...prev,
      ]);
    },
    [user]
  );

  const getEmployee = React.useCallback(
    (id: string) => employees.find((e) => e.id === id),
    [employees]
  );
  const getProjectByName = React.useCallback(
    (name: string) => projects.find((p) => p.name === name),
    [projects]
  );

  /* ------------------------------ attendance ----------------------------- */
  const getAttendance = React.useCallback<AppState["getAttendance"]>(
    (employeeId, date = todayISO()) =>
      attendance.find((a) => a.employeeId === employeeId && a.date === date),
    [attendance]
  );

  const clockIn = React.useCallback<AppState["clockIn"]>(
    (employeeId) => {
      const today = todayISO();
      const now = new Date().toISOString();
      setAttendance((prev) => {
        const existing = prev.find((a) => a.employeeId === employeeId && a.date === today);
        if (existing) {
          return prev.map((a) =>
            a.id === existing.id ? { ...a, clockIn: a.clockIn ?? now, clockOut: null } : a
          );
        }
        return [
          ...prev,
          { id: uid("att"), employeeId, date: today, clockIn: now, clockOut: null, breaks: [] },
        ];
      });
      logActivity("clocked in", "for the day", "auth");
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const clockOut = React.useCallback<AppState["clockOut"]>((employeeId) => {
    const today = todayISO();
    const now = new Date().toISOString();
    setAttendance((prev) =>
      prev.map((a) =>
        a.employeeId === employeeId && a.date === today
          ? {
              ...a,
              clockOut: now,
              breaks: a.breaks.map((b) => (b.end === null ? { ...b, end: now } : b)),
            }
          : a
      )
    );
  }, []);

  const startBreak = React.useCallback<AppState["startBreak"]>((employeeId) => {
    const today = todayISO();
    const now = new Date().toISOString();
    const b: BreakEntry = { id: uid("bk"), start: now, end: null };
    setAttendance((prev) =>
      prev.map((a) =>
        a.employeeId === employeeId && a.date === today && !a.breaks.some((x) => x.end === null)
          ? { ...a, breaks: [...a.breaks, b] }
          : a
      )
    );
  }, []);

  const endBreak = React.useCallback<AppState["endBreak"]>((employeeId) => {
    const today = todayISO();
    const now = new Date().toISOString();
    setAttendance((prev) =>
      prev.map((a) =>
        a.employeeId === employeeId && a.date === today
          ? { ...a, breaks: a.breaks.map((b) => (b.end === null ? { ...b, end: now } : b)) }
          : a
      )
    );
  }, []);

  /* ------------------------------ employees ------------------------------ */
  const addEmployee = React.useCallback<AppState["addEmployee"]>(
    (e) => {
      const created: Employee = { ...e, id: uid("e") };
      setEmployees((prev) => [created, ...prev]);
      logActivity("added a new employee", created.name, "employee");
      return created;
    },
    [logActivity]
  );
  const updateEmployee = React.useCallback<AppState["updateEmployee"]>((id, patch) => {
    setEmployees((prev) => prev.map((e) => (e.id === id ? { ...e, ...patch } : e)));
  }, []);
  const deleteEmployee = React.useCallback<AppState["deleteEmployee"]>((id) => {
    setEmployees((prev) => prev.filter((e) => e.id !== id));
  }, []);
  const setEmployeeStatus = React.useCallback<AppState["setEmployeeStatus"]>((id, status) => {
    setEmployees((prev) => prev.map((e) => (e.id === id ? { ...e, status } : e)));
  }, []);

  /* ----------------------------- work updates ---------------------------- */
  const addWorkUpdate = React.useCallback<AppState["addWorkUpdate"]>(
    (w) => {
      const created: WorkUpdate = { ...w, id: uid("w") };
      setWorkUpdates((prev) => [created, ...prev.filter((x) => x.id !== created.id)]);
      if (!w.isDraft) logActivity("submitted a work update for", w.project, "work");
      return created;
    },
    [logActivity]
  );
  const updateWorkUpdate = React.useCallback<AppState["updateWorkUpdate"]>((id, patch) => {
    setWorkUpdates((prev) => prev.map((w) => (w.id === id ? { ...w, ...patch } : w)));
  }, []);
  const deleteWorkUpdate = React.useCallback<AppState["deleteWorkUpdate"]>((id) => {
    setWorkUpdates((prev) => prev.filter((w) => w.id !== id));
  }, []);
  const addComment = React.useCallback<AppState["addComment"]>(
    (workId, authorId, body, parentId = null) => {
      const comment: WorkComment = {
        id: uid("c"),
        authorId,
        body,
        createdAt: new Date().toISOString(),
        parentId,
      };
      setWorkUpdates((prev) =>
        prev.map((w) => (w.id === workId ? { ...w, comments: [...w.comments, comment] } : w))
      );
      logActivity(parentId ? "replied in a thread on" : "commented on", "a work update", "comment");
    },
    [logActivity]
  );
  const setReviewStatus = React.useCallback<AppState["setReviewStatus"]>(
    (workId, status) => {
      setWorkUpdates((prev) => prev.map((w) => (w.id === workId ? { ...w, reviewStatus: status } : w)));
      const map: Record<string, string> = {
        approved: "approved",
        rejected: "rejected",
        needs_changes: "requested changes on",
        reviewed: "marked as reviewed",
        pending: "reset review on",
      };
      logActivity(map[status] ?? "reviewed", "a work update", "review");
    },
    [logActivity]
  );

  /* -------------------------------- events ------------------------------- */
  const addEvent = React.useCallback<AppState["addEvent"]>(
    (e) => {
      const created: CalendarEvent = { ...e, id: uid("ev") };
      setEvents((prev) => [...prev, created]);
      logActivity("created event", created.title, "event");
      return created;
    },
    [logActivity]
  );
  const updateEvent = React.useCallback<AppState["updateEvent"]>((id, patch) => {
    setEvents((prev) => prev.map((e) => (e.id === id ? { ...e, ...patch } : e)));
  }, []);
  const deleteEvent = React.useCallback<AppState["deleteEvent"]>((id) => {
    setEvents((prev) => prev.filter((e) => e.id !== id));
  }, []);

  /* ----------------------------- notifications --------------------------- */
  const markNotificationRead = React.useCallback((id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  }, []);
  const markAllNotificationsRead = React.useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);
  const deleteNotification = React.useCallback((id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  }, []);

  const value = React.useMemo<AppState>(
    () => ({
      employees,
      projects,
      workUpdates,
      events,
      notifications,
      activities,
      attendance,
      getEmployee,
      getProjectByName,
      getAttendance,
      clockIn,
      clockOut,
      startBreak,
      endBreak,
      addEmployee,
      updateEmployee,
      deleteEmployee,
      setEmployeeStatus,
      addWorkUpdate,
      updateWorkUpdate,
      deleteWorkUpdate,
      addComment,
      setReviewStatus,
      addEvent,
      updateEvent,
      deleteEvent,
      markNotificationRead,
      markAllNotificationsRead,
      deleteNotification,
    }),
    [
      employees,
      projects,
      workUpdates,
      events,
      notifications,
      activities,
      attendance,
      getEmployee,
      getProjectByName,
      getAttendance,
      clockIn,
      clockOut,
      startBreak,
      endBreak,
      addEmployee,
      updateEmployee,
      deleteEmployee,
      setEmployeeStatus,
      addWorkUpdate,
      updateWorkUpdate,
      deleteWorkUpdate,
      addComment,
      setReviewStatus,
      addEvent,
      updateEvent,
      deleteEvent,
      markNotificationRead,
      markAllNotificationsRead,
      deleteNotification,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = React.useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used within AppProvider");
  return ctx;
}
