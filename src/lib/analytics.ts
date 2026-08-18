import type { Employee, WorkUpdate } from "@/types";

const DAY = 86400000;

/** The backend doesn't track logged hours or a completion percentage — approximate both from status. */
function statusCompletion(status: WorkUpdate["status"]): number {
  switch (status) {
    case "completed":
      return 100;
    case "in_progress":
      return 60;
    case "blocked":
      return 30;
    default:
      return 0;
  }
}

function dateKey(offsetDays: number): { iso: string; label: string; weekday: string } {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setTime(d.getTime() + offsetDays * DAY);
  return {
    iso: d.toISOString().slice(0, 10),
    label: new Intl.DateTimeFormat("en-US", { day: "numeric", month: "short" }).format(d),
    weekday: new Intl.DateTimeFormat("en-US", { weekday: "short" }).format(d),
  };
}

/** Submitted vs completed updates over the last `days` days. */
export function getWorkTrend(updates: WorkUpdate[], days = 14) {
  const rows: { label: string; submitted: number; completed: number; hours: number }[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const { iso, label } = dateKey(-i);
    const dayUpdates = updates.filter((u) => u.date === iso && !u.isDraft);
    rows.push({
      label,
      submitted: dayUpdates.length,
      completed: dayUpdates.filter((u) => u.status === "completed").length,
      hours: Math.round(dayUpdates.reduce((s, u) => s + statusCompletion(u.status) / 100 * 8, 0)),
    });
  }
  return rows;
}

/** Average completion % by weekday for the current dataset. */
export function getWeeklyProductivity(updates: WorkUpdate[]) {
  const buckets: Record<string, { total: number; count: number }> = {};
  const order = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  order.forEach((d) => (buckets[d] = { total: 0, count: 0 }));
  updates
    .filter((u) => !u.isDraft)
    .forEach((u) => {
      const wd = new Intl.DateTimeFormat("en-US", { weekday: "short" }).format(new Date(u.date));
      if (!buckets[wd]) buckets[wd] = { total: 0, count: 0 };
      buckets[wd].total += statusCompletion(u.status);
      buckets[wd].count += 1;
    });
  return order.map((d) => ({
    label: d,
    productivity: buckets[d].count ? Math.round(buckets[d].total / buckets[d].count) : 0,
  }));
}

/** Total hours logged per ISO week (last 4 weeks). */
export function getMonthlyProductivity(updates: WorkUpdate[]) {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const rows: { label: string; hours: number; updates: number }[] = [];
  for (let w = 3; w >= 0; w--) {
    const start = new Date(now.getTime() - (w * 7 + now.getDay()) * DAY);
    const end = new Date(start.getTime() + 7 * DAY);
    const inWeek = updates.filter((u) => {
      const t = new Date(u.date).getTime();
      return t >= start.getTime() && t < end.getTime() && !u.isDraft;
    });
    rows.push({
      label: `Week ${4 - w}`,
      hours: Math.round(inWeek.reduce((s, u) => s + statusCompletion(u.status) / 100 * 8, 0)),
      updates: inWeek.length,
    });
  }
  return rows;
}

/** Top contributors by number of submitted updates. */
export function getEmployeeActivity(updates: WorkUpdate[], employees: Employee[], limit = 6) {
  const counts: Record<string, number> = {};
  updates
    .filter((u) => !u.isDraft)
    .forEach((u) => (counts[u.employeeId] = (counts[u.employeeId] ?? 0) + 1));
  return Object.entries(counts)
    .map(([id, count]) => ({
      id,
      name: employees.find((e) => e.id === id)?.name ?? "Unknown",
      count,
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, limit)
    .map((r) => ({ ...r, label: r.name.split(" ")[0] }));
}

/** Distribution of work statuses. */
export function getStatusDistribution(updates: WorkUpdate[]) {
  const today = new Date().toISOString().slice(0, 10);
  const todays = updates.filter((u) => u.date === today && !u.isDraft);
  return todays;
}
