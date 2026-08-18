"use client";

import * as React from "react";
import type {
  ActivityItem,
  AppNotification,
  CalendarEvent,
  Employee,
  ReviewStatus,
  Task,
  Team,
  WorkUpdate,
} from "@/types";
import { activitiesApi, employeesApi, eventsApi, notificationsApi, tasksApi, teamsApi, workUpdatesApi } from "@/services/api";
import { useAuth } from "./auth-context";

interface AppState {
  employees: Employee[];
  teams: Team[];
  workUpdates: WorkUpdate[];
  events: CalendarEvent[];
  notifications: AppNotification[];
  activities: ActivityItem[];
  tasks: Task[];
  isLoading: boolean;
  refresh: () => Promise<void>;

  // lookups
  getEmployee: (id: string) => Employee | undefined;

  // employees
  addEmployee: (e: Record<string, unknown>) => Promise<Employee>;
  updateEmployee: (id: string, patch: Partial<Employee>) => Promise<void>;
  deleteEmployee: (id: string) => Promise<void>;
  setEmployeeStatus: (id: string, status: Employee["status"]) => Promise<void>;
  resendInvite: (id: string) => Promise<void>;

  // work updates
  addWorkUpdate: (w: Record<string, unknown>) => Promise<WorkUpdate>;
  updateWorkUpdate: (id: string, patch: Record<string, unknown>) => Promise<void>;
  deleteWorkUpdate: (id: string) => Promise<void>;
  addComment: (workId: string, authorId: string, body: string, parentId?: string | null) => Promise<void>;
  setReviewStatus: (workId: string, status: ReviewStatus) => Promise<void>;
  addRemark: (workId: string, type: "remark" | "rework", body: string) => Promise<void>;
  resolveRemark: (workId: string, remarkId: string) => Promise<void>;
  verifyWork: (workId: string) => Promise<void>;

  // events
  addEvent: (e: Record<string, unknown>) => Promise<CalendarEvent>;
  updateEvent: (id: string, patch: Record<string, unknown>) => Promise<void>;
  deleteEvent: (id: string) => Promise<void>;

  // notifications
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  deleteNotification: (id: string) => Promise<void>;

  // tasks
  addTask: (t: Record<string, unknown>) => Promise<Task>;
  updateTask: (id: string, patch: Record<string, unknown>) => Promise<void>;
  deleteTask: (id: string) => Promise<void>;
  verifyTask: (id: string) => Promise<void>;
  reviewTask: (id: string, status: ReviewStatus) => Promise<void>;
  addTaskComment: (taskId: string, body: string, parentId?: string | null) => Promise<void>;
}

const AppContext = React.createContext<AppState | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [employees, setEmployees] = React.useState<Employee[]>([]);
  const [teams, setTeams] = React.useState<Team[]>([]);
  const [workUpdates, setWorkUpdates] = React.useState<WorkUpdate[]>([]);
  const [events, setEvents] = React.useState<CalendarEvent[]>([]);
  const [notifications, setNotifications] = React.useState<AppNotification[]>([]);
  const [activities, setActivities] = React.useState<ActivityItem[]>([]);
  const [tasks, setTasks] = React.useState<Task[]>([]);
  const [isLoading, setLoading] = React.useState(true);

  const loadAll = React.useCallback(async () => {
    const [emp, tm, wu, ev, nt, ac, tk] = await Promise.all([
      employeesApi.list(),
      teamsApi.list(),
      workUpdatesApi.list(),
      eventsApi.list(),
      notificationsApi.list(),
      activitiesApi.list(),
      tasksApi.list(),
    ]);
    setEmployees(emp);
    setTeams(tm);
    setWorkUpdates(wu);
    setEvents(ev);
    setNotifications(nt);
    setActivities(ac);
    setTasks(tk);
  }, []);

  React.useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    loadAll().finally(() => setLoading(false));
  }, [user, loadAll]);

  const refresh = React.useCallback(() => loadAll(), [loadAll]);

  const getEmployee = React.useCallback((id: string) => employees.find((e) => e.id === id), [employees]);

  /* ------------------------------ employees ------------------------------ */
  const addEmployee = React.useCallback(async (e: Record<string, unknown>) => {
    const created = await employeesApi.create(e);
    setEmployees((prev) => [created, ...prev]);
    return created;
  }, []);
  const updateEmployee = React.useCallback(async (id: string, patch: Partial<Employee>) => {
    const updated = await employeesApi.update(id, patch as Record<string, unknown>);
    setEmployees((prev) => prev.map((e) => (e.id === id ? updated : e)));
  }, []);
  const deleteEmployee = React.useCallback(async (id: string) => {
    await employeesApi.remove(id);
    setEmployees((prev) => prev.filter((e) => e.id !== id));
  }, []);
  const setEmployeeStatus = React.useCallback(async (id: string, status: Employee["status"]) => {
    const updated = await employeesApi.update(id, { status });
    setEmployees((prev) => prev.map((e) => (e.id === id ? updated : e)));
  }, []);
  const resendInvite = React.useCallback(async (id: string) => {
    await employeesApi.resendInvite(id);
  }, []);

  /* ----------------------------- work updates ---------------------------- */
  const addWorkUpdate = React.useCallback(async (w: Record<string, unknown>) => {
    const created = await workUpdatesApi.create(w);
    setWorkUpdates((prev) => [created, ...prev.filter((x) => x.id !== created.id)]);
    return created;
  }, []);
  const updateWorkUpdate = React.useCallback(async (id: string, patch: Record<string, unknown>) => {
    const updated = await workUpdatesApi.update(id, patch);
    setWorkUpdates((prev) => prev.map((w) => (w.id === id ? updated : w)));
  }, []);
  const deleteWorkUpdate = React.useCallback(async (id: string) => {
    await workUpdatesApi.remove(id);
    setWorkUpdates((prev) => prev.filter((w) => w.id !== id));
  }, []);
  const addComment = React.useCallback(async (workId: string, _authorId: string, body: string, parentId: string | null = null) => {
    const comment = await workUpdatesApi.addComment(workId, body, parentId);
    setWorkUpdates((prev) => prev.map((w) => (w.id === workId ? { ...w, comments: [...w.comments, comment] } : w)));
  }, []);
  const setReviewStatus = React.useCallback(async (workId: string, status: ReviewStatus) => {
    const updated = await workUpdatesApi.review(workId, status);
    setWorkUpdates((prev) => prev.map((w) => (w.id === workId ? updated : w)));
  }, []);
  const addRemark = React.useCallback(async (workId: string, type: "remark" | "rework", body: string) => {
    const { work } = await workUpdatesApi.addRemark(workId, type, body);
    setWorkUpdates((prev) => prev.map((w) => (w.id === workId ? work : w)));
  }, []);
  const resolveRemark = React.useCallback(async (workId: string, remarkId: string) => {
    const remark = await workUpdatesApi.resolveRemark(workId, remarkId);
    setWorkUpdates((prev) =>
      prev.map((w) => (w.id === workId ? { ...w, remarks: w.remarks.map((r) => (r.id === remarkId ? remark : r)) } : w))
    );
  }, []);
  const verifyWork = React.useCallback(async (workId: string) => {
    const updated = await workUpdatesApi.verify(workId);
    setWorkUpdates((prev) => prev.map((w) => (w.id === workId ? updated : w)));
  }, []);

  /* -------------------------------- events ------------------------------- */
  const addEvent = React.useCallback(async (e: Record<string, unknown>) => {
    const created = await eventsApi.create(e);
    setEvents((prev) => [...prev, created]);
    return created;
  }, []);
  const updateEvent = React.useCallback(async (id: string, patch: Record<string, unknown>) => {
    const updated = await eventsApi.update(id, patch);
    setEvents((prev) => prev.map((e) => (e.id === id ? updated : e)));
  }, []);
  const deleteEvent = React.useCallback(async (id: string) => {
    await eventsApi.remove(id);
    setEvents((prev) => prev.filter((e) => e.id !== id));
  }, []);

  /* ----------------------------- notifications --------------------------- */
  const markNotificationRead = React.useCallback(async (id: string) => {
    const updated = await notificationsApi.markRead(id);
    setNotifications((prev) => prev.map((n) => (n.id === id ? updated : n)));
  }, []);
  const markAllNotificationsRead = React.useCallback(async () => {
    await notificationsApi.markAllRead();
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);
  const deleteNotification = React.useCallback(async (id: string) => {
    await notificationsApi.remove(id);
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  }, []);

  /* --------------------------------- tasks -------------------------------- */
  const addTask = React.useCallback(async (t: Record<string, unknown>) => {
    const created = await tasksApi.create(t);
    setTasks((prev) => [created, ...prev.filter((x) => x.id !== created.id)]);
    return created;
  }, []);
  const updateTask = React.useCallback(async (id: string, patch: Record<string, unknown>) => {
    const updated = await tasksApi.update(id, patch);
    setTasks((prev) => prev.map((t) => (t.id === id ? updated : t)));
  }, []);
  const deleteTask = React.useCallback(async (id: string) => {
    await tasksApi.remove(id);
    setTasks((prev) => prev.filter((t) => t.id !== id));
  }, []);
  const verifyTask = React.useCallback(async (id: string) => {
    const updated = await tasksApi.verify(id);
    setTasks((prev) => prev.map((t) => (t.id === id ? updated : t)));
  }, []);
  const reviewTask = React.useCallback(async (id: string, status: ReviewStatus) => {
    const updated = await tasksApi.review(id, status);
    setTasks((prev) => prev.map((t) => (t.id === id ? updated : t)));
  }, []);
  const addTaskComment = React.useCallback(async (taskId: string, body: string, parentId: string | null = null) => {
    const comment = await tasksApi.addComment(taskId, body, parentId);
    setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, comments: [...t.comments, comment] } : t)));
  }, []);

  const value = React.useMemo<AppState>(
    () => ({
      employees,
      teams,
      workUpdates,
      events,
      notifications,
      activities,
      tasks,
      isLoading,
      refresh,
      getEmployee,
      addEmployee,
      updateEmployee,
      deleteEmployee,
      setEmployeeStatus,
      resendInvite,
      addWorkUpdate,
      updateWorkUpdate,
      deleteWorkUpdate,
      addComment,
      setReviewStatus,
      addRemark,
      resolveRemark,
      verifyWork,
      addEvent,
      updateEvent,
      deleteEvent,
      markNotificationRead,
      markAllNotificationsRead,
      deleteNotification,
      addTask,
      updateTask,
      deleteTask,
      verifyTask,
      reviewTask,
      addTaskComment,
    }),
    [
      employees,
      teams,
      workUpdates,
      events,
      notifications,
      activities,
      tasks,
      isLoading,
      refresh,
      getEmployee,
      addEmployee,
      updateEmployee,
      deleteEmployee,
      setEmployeeStatus,
      resendInvite,
      addWorkUpdate,
      updateWorkUpdate,
      deleteWorkUpdate,
      addComment,
      setReviewStatus,
      addRemark,
      resolveRemark,
      verifyWork,
      addEvent,
      updateEvent,
      deleteEvent,
      markNotificationRead,
      markAllNotificationsRead,
      deleteNotification,
      addTask,
      updateTask,
      deleteTask,
      verifyTask,
      reviewTask,
      addTaskComment,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = React.useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used within AppProvider");
  return ctx;
}
