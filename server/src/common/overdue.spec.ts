import { isOverdue } from "./overdue";

describe("isOverdue", () => {
  it("is not overdue when the due date is in the future", () => {
    const now = new Date("2026-08-14T00:00:00.000Z");
    const due = new Date("2026-08-20T00:00:00.000Z");
    expect(isOverdue(due, now)).toBe(false);
  });

  it("is not overdue exactly on the due date", () => {
    const now = new Date("2026-08-14T00:00:00.000Z");
    expect(isOverdue(now, now)).toBe(false);
  });

  it("is not overdue within the 3-day grace period", () => {
    const due = new Date("2026-08-14T00:00:00.000Z");
    const now = new Date("2026-08-16T12:00:00.000Z"); // 2.5 days past
    expect(isOverdue(due, now)).toBe(false);
  });

  it("is not overdue at exactly 3 days past", () => {
    const due = new Date("2026-08-14T00:00:00.000Z");
    const now = new Date("2026-08-17T00:00:00.000Z"); // exactly 3 days
    expect(isOverdue(due, now)).toBe(false);
  });

  it("is overdue once more than 3 days have passed", () => {
    const due = new Date("2026-08-14T00:00:00.000Z");
    const now = new Date("2026-08-17T00:00:01.000Z"); // 3 days + 1 second
    expect(isOverdue(due, now)).toBe(true);
  });

  it("is clearly overdue a week past", () => {
    const due = new Date("2026-08-01T00:00:00.000Z");
    const now = new Date("2026-08-14T00:00:00.000Z");
    expect(isOverdue(due, now)).toBe(true);
  });
});
