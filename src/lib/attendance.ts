import type { AttendanceRecord, AttendanceState } from "@/types";

export function attendanceState(rec: AttendanceRecord | undefined): AttendanceState {
  if (!rec || !rec.clockIn) return "not_clocked_in";
  if (rec.clockOut) return "clocked_out";
  if (rec.breaks.some((b) => b.end === null)) return "on_break";
  return "working";
}

/** Total break time in ms (ongoing break counts up to `now`). */
export function breakMs(rec: AttendanceRecord | undefined, now: number): number {
  if (!rec) return 0;
  return rec.breaks.reduce((sum, b) => {
    const start = new Date(b.start).getTime();
    const end = b.end ? new Date(b.end).getTime() : now;
    return sum + Math.max(end - start, 0);
  }, 0);
}

/** Worked time in ms: clock-in → (clock-out or now) minus break time. */
export function workedMs(rec: AttendanceRecord | undefined, now: number): number {
  if (!rec || !rec.clockIn) return 0;
  const start = new Date(rec.clockIn).getTime();
  const end = rec.clockOut ? new Date(rec.clockOut).getTime() : now;
  return Math.max(end - start - breakMs(rec, now), 0);
}

export function formatDuration(ms: number): string {
  const totalSec = Math.floor(ms / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function formatDurationShort(ms: number): string {
  const totalMin = Math.floor(ms / 60000);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h === 0) return `${m}m`;
  return `${h}h ${String(m).padStart(2, "0")}m`;
}

export const ATTENDANCE_STATE_META: Record<
  AttendanceState,
  { label: string; badge: "success" | "warning" | "muted" | "info"; dot: string }
> = {
  not_clocked_in: { label: "Not Clocked In", badge: "muted", dot: "bg-muted-foreground" },
  working: { label: "Working", badge: "success", dot: "bg-success" },
  on_break: { label: "On Break", badge: "warning", dot: "bg-warning" },
  clocked_out: { label: "Clocked Out", badge: "info", dot: "bg-info" },
};
