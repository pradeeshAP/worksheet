import type {
  ActivityItem,
  AppNotification,
  AttendanceRecord,
  BreakEntry,
  CalendarEvent,
  Priority,
  ReviewStatus,
  WorkComment,
  WorkStatus,
  WorkUpdate,
} from "@/types";
import { EMPLOYEES } from "./employees";
import { PROJECTS, TASK_LIBRARY } from "./projects";

/* --------------------------- deterministic RNG --------------------------- */
function mulberry32(seed: number) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rnd = mulberry32(20260711);
const pick = <T>(arr: readonly T[]): T => arr[Math.floor(rnd() * arr.length)];
const chance = (p: number) => rnd() < p;

/* ------------------------------ date helpers ----------------------------- */
function startOfToday(): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}
const TODAY = startOfToday();
export const TODAY_ISO = TODAY.toISOString().slice(0, 10);

function addDays(base: Date, days: number): Date {
  const d = new Date(base);
  d.setDate(d.getDate() + days);
  return d;
}
function dateISO(d: Date): string {
  return d.toISOString().slice(0, 10);
}
function atTime(d: Date, hh: number, mm: number): string {
  const x = new Date(d);
  x.setHours(hh, mm, 0, 0);
  return x.toISOString();
}
function hoursBetween(start: string, end: string): number {
  const [sh, sm] = start.split(":").map(Number);
  const [eh, em] = end.split(":").map(Number);
  return Math.round(((eh * 60 + em - (sh * 60 + sm)) / 60) * 10) / 10;
}

/* ------------------------------- work updates ---------------------------- */
const PRIORITIES: Priority[] = ["low", "medium", "high", "critical"];
const WORK_STATUSES: WorkStatus[] = ["not_started", "in_progress", "blocked", "completed"];
const REVIEW_STATUSES: ReviewStatus[] = ["pending", "approved", "needs_changes", "rejected", "reviewed"];

const CONTRIBUTORS = EMPLOYEES.filter(
  (e) => e.status === "active" && ["Engineering", "Design", "DevOps", "Quality Assurance", "Data & Analytics"].includes(e.department)
);

const ACHIEVEMENTS = [
  "Closed 3 long-standing bugs and shipped to staging.",
  "Cut API p95 latency from 820ms to 310ms.",
  "Onboarded a new teammate to the module.",
  "Reached 92% unit test coverage on the service.",
  "Demoed the feature to the product team — positive feedback.",
];
const ISSUES = [
  "Intermittent 500s from the billing provider sandbox.",
  "Flaky CI on the integration suite.",
  "Design spec for the empty state is still pending.",
  "Staging DB migration blocked by a lock.",
  "",
];
const BLOCKERS = [
  "Waiting on API keys from the vendor.",
  "Need review approval on PR #482.",
  "Dependent service not deployed to staging yet.",
  "",
  "",
];
const SOLUTIONS = [
  "Added a retry with exponential backoff.",
  "Pinned the dependency version to unblock CI.",
  "Paired with QA to reproduce and isolate the case.",
  "Escalated to the platform team.",
  "",
];
const PLANS = [
  "Wrap up the remaining edge cases and open a PR.",
  "Start on the reporting module and sync with design.",
  "Address review comments and deploy to staging.",
  "Write integration tests and update the docs.",
  "Investigate the memory leak reported by QA.",
];

function buildComments(employeeId: string, adminId: string, day: Date): WorkComment[] {
  const thread: WorkComment[] = [];
  const c1: WorkComment = {
    id: `c_${employeeId}_${dateISO(day)}_1`,
    authorId: adminId,
    body: "Nice progress. Can you clarify what's blocking the billing webhook, and do you need another pair of eyes?",
    createdAt: atTime(day, 16, 12),
    parentId: null,
    mentions: [employeeId],
  };
  thread.push(c1);
  if (chance(0.7)) {
    thread.push({
      id: `c_${employeeId}_${dateISO(day)}_2`,
      authorId: employeeId,
      body: "Thanks! It's the sandbox returning 500s intermittently. I've added retries — should be green by tomorrow.",
      createdAt: atTime(day, 16, 40),
      parentId: c1.id,
    });
  }
  return thread;
}

function generateWorkUpdates(): WorkUpdate[] {
  const updates: WorkUpdate[] = [];
  const admin = "e1";
  for (let dayOffset = 0; dayOffset >= -20; dayOffset--) {
    const day = addDays(TODAY, dayOffset);
    const dow = day.getDay();
    const isWeekend = dow === 0 || dow === 6;
    for (const emp of CONTRIBUTORS) {
      // Not everyone submits every day; today is partially submitted.
      if (isWeekend && chance(0.75)) continue;
      if (dayOffset === 0 && chance(0.35)) continue; // some pending today
      if (chance(0.12)) continue; // occasional miss

      const project = pick(PROJECTS);
      const module = pick(project.modules);
      const start = pick(["09:00", "09:30", "10:00", "10:15"]);
      const end = pick(["17:30", "18:00", "18:30", "19:00"]);
      const status: WorkStatus =
        dayOffset === 0 ? pick(["in_progress", "in_progress", "blocked", "completed"]) : pick(WORK_STATUSES);
      const completion =
        status === "completed" ? 100 : status === "not_started" ? Math.floor(rnd() * 20) : 20 + Math.floor(rnd() * 70);
      const isToday = dayOffset === 0;
      const reviewStatus: ReviewStatus = isToday
        ? "pending"
        : chance(0.55)
        ? "approved"
        : pick(REVIEW_STATUSES);
      const hasThread = chance(0.28);

      updates.push({
        id: `w_${emp.id}_${dateISO(day)}`,
        employeeId: emp.id,
        date: dateISO(day),
        startTime: start,
        endTime: end,
        hoursWorked: hoursBetween(start, end),
        project: project.name,
        module,
        task: pick(TASK_LIBRARY),
        description:
          "Focused on the " +
          module.toLowerCase() +
          " workstream for " +
          project.name +
          ". Broke the task into smaller units, implemented the core logic, and validated against the acceptance criteria.",
        priority: pick(PRIORITIES),
        status,
        completion,
        issues: pick(ISSUES),
        blockers: pick(BLOCKERS),
        solutions: pick(SOLUTIONS),
        achievements: pick(ACHIEVEMENTS),
        tomorrowPlan: pick(PLANS),
        attachments: chance(0.25)
          ? [{ id: `a_${emp.id}_${dateISO(day)}`, name: "screenshot-review.png", size: 284000, type: "image/png" }]
          : [],
        reviewStatus,
        isDraft: false,
        submittedAt: atTime(day, 18, 5),
        comments: hasThread ? buildComments(emp.id, admin, day) : [],
      });
    }
  }
  return updates;
}

export const WORK_UPDATES: WorkUpdate[] = generateWorkUpdates();

/* --------------------------------- events -------------------------------- */
function firstOfMonth(): Date {
  const d = new Date(TODAY);
  d.setDate(1);
  return d;
}

function generateEvents(): CalendarEvent[] {
  const events: CalendarEvent[] = [];
  const mStart = firstOfMonth();

  // Daily stand-ups (weekdays) across the month
  for (let i = 0; i < 28; i++) {
    const day = addDays(mStart, i);
    const dow = day.getDay();
    if (dow === 0 || dow === 6) continue;
    events.push({
      id: `ev_standup_${dateISO(day)}`,
      title: "Engineering Daily Stand-up",
      category: "meeting",
      start: atTime(day, 9, 30),
      end: atTime(day, 9, 45),
      allDay: false,
      location: "Zoom · Eng Room",
      description: "Quick sync on yesterday, today and blockers.",
      attendees: ["e1", "e2", "e3", "e5", "e9", "e15"],
      ownerId: "e2",
      reminderMinutes: 10,
      recurrence: "daily",
    });
  }

  const seeds: Omit<CalendarEvent, "id">[] = [
    {
      title: "Atlas Sprint Review",
      category: "meeting",
      start: atTime(addDays(TODAY, 0), 15, 0),
      end: atTime(addDays(TODAY, 0), 16, 0),
      allDay: false,
      location: "Conf Room A",
      description: "Review sprint 24 deliverables with stakeholders.",
      attendees: ["e1", "e2", "e4", "e9"],
      ownerId: "e1",
      reminderMinutes: 15,
      recurrence: "none",
    },
    {
      title: "1:1 — Aarav & Diya",
      category: "meeting",
      start: atTime(addDays(TODAY, 0), 11, 30),
      end: atTime(addDays(TODAY, 0), 12, 0),
      allDay: false,
      location: "Zoom",
      ownerId: "e1",
      attendees: ["e1", "e2"],
      reminderMinutes: 10,
      recurrence: "none",
    },
    {
      title: "Nova Mobile Release Deadline",
      category: "deadline",
      start: atTime(addDays(TODAY, 2), 18, 0),
      end: atTime(addDays(TODAY, 2), 18, 0),
      allDay: false,
      description: "Cut the v2.1 release branch and freeze.",
      ownerId: "e15",
      attendees: ["e15", "e17"],
      reminderMinutes: 60,
      recurrence: "none",
    },
    {
      title: "Orbit Analytics — ETL Cutover",
      category: "deadline",
      start: atTime(addDays(TODAY, 5), 12, 0),
      end: atTime(addDays(TODAY, 5), 12, 0),
      allDay: false,
      ownerId: "e10",
      attendees: ["e10", "e7"],
      reminderMinutes: 120,
      recurrence: "none",
    },
    {
      title: "Design Critique — Helio",
      category: "meeting",
      start: atTime(addDays(TODAY, 1), 14, 0),
      end: atTime(addDays(TODAY, 1), 15, 0),
      allDay: false,
      location: "Design Studio",
      ownerId: "e6",
      attendees: ["e6", "e4", "e18"],
      reminderMinutes: 15,
      recurrence: "none",
    },
    {
      title: "Company All-Hands (Q3)",
      category: "company",
      start: atTime(addDays(TODAY, 3), 16, 30),
      end: atTime(addDays(TODAY, 3), 17, 30),
      allDay: false,
      location: "Auditorium + Livestream",
      description: "Quarterly business update and roadmap reveal.",
      ownerId: "e1",
      reminderMinutes: 30,
      recurrence: "none",
    },
    {
      title: "Meera Krishnan's Birthday",
      category: "birthday",
      start: dateISO(addDays(TODAY, 4)),
      end: dateISO(addDays(TODAY, 4)),
      allDay: true,
      ownerId: "e12",
      recurrence: "none",
    },
    {
      title: "Independence Day (Holiday)",
      category: "holiday",
      start: dateISO(addDays(TODAY, 7)),
      end: dateISO(addDays(TODAY, 7)),
      allDay: true,
      description: "Office closed.",
      ownerId: "e12",
      recurrence: "none",
    },
    {
      title: "Security Audit — Sentinel",
      category: "task",
      start: atTime(addDays(TODAY, -1), 13, 0),
      end: atTime(addDays(TODAY, -1), 15, 0),
      allDay: false,
      ownerId: "e7",
      attendees: ["e7"],
      recurrence: "none",
    },
    {
      title: "Submit Timesheet Reminder",
      category: "reminder",
      start: atTime(addDays(TODAY, 0), 17, 30),
      end: atTime(addDays(TODAY, 0), 17, 30),
      allDay: false,
      ownerId: "e1",
      reminderMinutes: 15,
      recurrence: "weekly",
    },
    {
      title: "Dentist Appointment",
      category: "personal",
      start: atTime(addDays(TODAY, 6), 10, 0),
      end: atTime(addDays(TODAY, 6), 11, 0),
      allDay: false,
      ownerId: "e5",
      recurrence: "none",
    },
    {
      title: "Product Roadmap Workshop",
      category: "meeting",
      start: atTime(addDays(TODAY, -3), 10, 0),
      end: atTime(addDays(TODAY, -3), 12, 0),
      allDay: false,
      location: "Conf Room B",
      ownerId: "e4",
      attendees: ["e4", "e1", "e6", "e10"],
      recurrence: "none",
    },
  ];

  seeds.forEach((s, i) => events.push({ ...s, id: `ev_seed_${i}` }));
  return events;
}

export const EVENTS: CalendarEvent[] = generateEvents();

/* ----------------------------- notifications ----------------------------- */
export const NOTIFICATIONS: AppNotification[] = [
  {
    id: "n1",
    type: "review_request",
    title: "Work update awaiting review",
    body: "Kabir Nair submitted today's update for Atlas Platform.",
    createdAt: atTime(TODAY, 9, 12),
    read: false,
    actorId: "e3",
    href: "/work-updates",
  },
  {
    id: "n2",
    type: "comment_added",
    title: "New comment on your update",
    body: "Aarav Menon commented: “Can you clarify what's blocking the billing webhook?”",
    createdAt: atTime(TODAY, 8, 40),
    read: false,
    actorId: "e1",
    href: "/work-updates",
  },
  {
    id: "n3",
    type: "meeting_reminder",
    title: "Atlas Sprint Review at 3:00 PM",
    body: "Starting in 15 minutes · Conf Room A",
    createdAt: atTime(TODAY, 14, 45),
    read: false,
    actorId: "e1",
    href: "/calendar",
  },
  {
    id: "n4",
    type: "deadline_reminder",
    title: "Nova Mobile release deadline soon",
    body: "The v2.1 release freeze is in 2 days.",
    createdAt: atTime(addDays(TODAY, -1), 10, 0),
    read: true,
    href: "/calendar",
  },
  {
    id: "n5",
    type: "approval",
    title: "Your update was approved",
    body: "Diya Sharma approved your update from yesterday.",
    createdAt: atTime(addDays(TODAY, -1), 17, 20),
    read: true,
    actorId: "e2",
    href: "/work-updates",
  },
  {
    id: "n6",
    type: "reply_added",
    title: "Sara Thomas replied to a thread",
    body: "“Reproduced the flaky test — filed ATLAS-1290.”",
    createdAt: atTime(addDays(TODAY, -1), 15, 5),
    read: true,
    actorId: "e8",
    href: "/work-updates",
  },
  {
    id: "n7",
    type: "event_reminder",
    title: "Company All-Hands (Q3)",
    body: "Scheduled in 3 days · Auditorium + Livestream.",
    createdAt: atTime(addDays(TODAY, -2), 9, 0),
    read: true,
    href: "/calendar",
  },
  {
    id: "n8",
    type: "system",
    title: "Password policy updated",
    body: "Minimum length is now 10 characters. Update yours in Settings.",
    createdAt: atTime(addDays(TODAY, -4), 11, 30),
    read: true,
    href: "/settings",
  },
];

/* ------------------------------- attendance ------------------------------ */
/**
 * Today's attendance, anchored to the current moment so worked/break durations
 * read as realistic elapsed time. The two demo accounts (e1 admin, e5 employee)
 * are intentionally left un-clocked-in so the viewer can use the Clock In flow.
 */
function generateAttendance(): AttendanceRecord[] {
  const recs: AttendanceRecord[] = [];
  const now = Date.now();
  const active = EMPLOYEES.filter((e) => e.status === "active" && e.id !== "e1" && e.id !== "e5");

  active.forEach((e, i) => {
    const inAgoMs = (3 + (i % 4)) * 3600000 + ((i * 7) % 30) * 60000; // clocked in 3–6h ago
    const clockIn = new Date(now - inAgoMs).toISOString();
    const roll = rnd();
    const breaks: BreakEntry[] = [];
    let clockOut: string | null = null;

    if (roll < 0.18) {
      // currently on break
      breaks.push({ id: `bk_${e.id}`, start: new Date(now - 12 * 60000).toISOString(), end: null });
    } else if (roll < 0.3) {
      // finished for the day
      breaks.push({
        id: `bk_${e.id}`,
        start: new Date(now - inAgoMs + 3 * 3600000).toISOString(),
        end: new Date(now - inAgoMs + 3 * 3600000 + 32 * 60000).toISOString(),
      });
      clockOut = new Date(now - 18 * 60000).toISOString();
    } else if (roll < 0.72) {
      // working, took a break earlier
      breaks.push({
        id: `bk_${e.id}`,
        start: new Date(now - Math.floor(inAgoMs / 2)).toISOString(),
        end: new Date(now - Math.floor(inAgoMs / 2) + 26 * 60000).toISOString(),
      });
    }

    recs.push({ id: `att_${e.id}`, employeeId: e.id, date: TODAY_ISO, clockIn, clockOut, breaks });
  });

  return recs;
}

export const ATTENDANCE: AttendanceRecord[] = generateAttendance();

/* ------------------------------- activity -------------------------------- */
export const ACTIVITIES: ActivityItem[] = [
  { id: "act1", actorId: "e3", action: "submitted a work update for", target: "Atlas Platform", createdAt: atTime(TODAY, 9, 12), type: "work" },
  { id: "act2", actorId: "e1", action: "commented on", target: "Kabir's update", createdAt: atTime(TODAY, 9, 20), type: "comment" },
  { id: "act3", actorId: "e2", action: "approved", target: "Rohan's update", createdAt: atTime(TODAY, 8, 55), type: "review" },
  { id: "act4", actorId: "e6", action: "created event", target: "Design Critique — Helio", createdAt: atTime(TODAY, 8, 30), type: "event" },
  { id: "act5", actorId: "e1", action: "added a new employee", target: "Tara Menon", createdAt: atTime(addDays(TODAY, -1), 16, 10), type: "employee" },
  { id: "act6", actorId: "e7", action: "marked as blocked", target: "Sentinel Security", createdAt: atTime(addDays(TODAY, -1), 15, 40), type: "work" },
  { id: "act7", actorId: "e8", action: "replied in a thread on", target: "Atlas Platform", createdAt: atTime(addDays(TODAY, -1), 15, 5), type: "comment" },
  { id: "act8", actorId: "e10", action: "requested changes on", target: "Orbit ETL update", createdAt: atTime(addDays(TODAY, -1), 12, 0), type: "review" },
];
