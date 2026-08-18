const OVERDUE_THRESHOLD_DAYS = 3;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** True once a still-open work update's due date is more than 3 days in the past. */
export function isOverdue(dueDate: Date, now: Date): boolean {
  const daysPast = (now.getTime() - dueDate.getTime()) / MS_PER_DAY;
  return daysPast > OVERDUE_THRESHOLD_DAYS;
}
