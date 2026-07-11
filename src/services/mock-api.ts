/**
 * Mock service layer.
 *
 * This module simulates the network boundary of a real backend. Every method
 * returns a Promise with a small artificial latency so that swapping these
 * implementations for real `fetch` calls later requires no changes to the
 * components/contexts that consume them. The in-memory contexts currently read
 * the seed data synchronously; this layer exists to document the intended
 * production architecture and to provide a drop-in async surface.
 */
import { EMPLOYEES } from "@/data/employees";
import { PROJECTS } from "@/data/projects";
import { ACTIVITIES, EVENTS, NOTIFICATIONS, WORK_UPDATES } from "@/data/seed";
import { SESSIONS } from "@/data/sessions";
import type {
  ActivityItem,
  AppNotification,
  CalendarEvent,
  Employee,
  Project,
  Session,
  WorkUpdate,
} from "@/types";

const LATENCY = 250;

function delay<T>(data: T): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(structuredClone(data)), LATENCY));
}

export const mockApi = {
  employees: {
    list: (): Promise<Employee[]> => delay(EMPLOYEES),
    get: (id: string): Promise<Employee | undefined> => delay(EMPLOYEES.find((e) => e.id === id)),
  },
  projects: {
    list: (): Promise<Project[]> => delay(PROJECTS),
  },
  workUpdates: {
    list: (): Promise<WorkUpdate[]> => delay(WORK_UPDATES),
    byEmployee: (employeeId: string): Promise<WorkUpdate[]> =>
      delay(WORK_UPDATES.filter((w) => w.employeeId === employeeId)),
  },
  events: {
    list: (): Promise<CalendarEvent[]> => delay(EVENTS),
  },
  notifications: {
    list: (): Promise<AppNotification[]> => delay(NOTIFICATIONS),
  },
  activities: {
    list: (): Promise<ActivityItem[]> => delay(ACTIVITIES),
  },
  sessions: {
    list: (): Promise<Session[]> => delay(SESSIONS),
  },
};

export type MockApi = typeof mockApi;
