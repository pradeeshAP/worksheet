/**
 * One-off import of the real work-update history from the team's Excel
 * tracker (Project YDOT_814551.xlsx, "All Tasks" + "Shree Nikesh" sheets).
 * Run once: `npx ts-node prisma/import-work-updates.ts <path-to-json>`.
 *
 * The JSON input is produced by a Python/pandas extraction pass (not
 * checked into this repo) that normalizes the spreadsheet's mixed date
 * formats (real datetimes, Excel serials, DD-MM-YYYY and "DD Mon YYYY"
 * strings) and maps the sheet's free-text employee/assignor names onto the
 * real seeded employee IDs. This script only does the DB write side:
 * validating each row against the real employee/team rows that must
 * already exist (run `prisma:seed` first) and creating one WorkUpdate per
 * row, skipping rows whose data doesn't resolve to a real record instead
 * of aborting the whole batch.
 */
import { PrismaClient } from "@prisma/client";
import * as fs from "fs";

const prisma = new PrismaClient();

interface ImportRow {
  employeeId: string;
  date: string;
  project: string;
  teamId: string;
  section: string;
  module: string;
  feature: string;
  task: string;
  description: string;
  assignorId: string | null;
  startDate: string;
  dueDate: string;
  endDate: string | null;
  status: "not_started" | "in_progress" | "blocked" | "completed";
  queueStatus: "backlog" | "todo" | "in_progress" | "in_review" | "done" | "on_hold";
  issues: string;
  blockers: string;
  solutions: string;
  achievements: string;
  tomorrowPlan: string;
  isDraft: boolean;
  verificationStatus: "not_submitted" | "pending" | "verified" | "rework";
  sourceSheet: string;
}

async function main() {
  const jsonPath = process.argv[2];
  if (!jsonPath) {
    throw new Error("Usage: ts-node prisma/import-work-updates.ts <path-to-json>");
  }
  const rows: ImportRow[] = JSON.parse(fs.readFileSync(jsonPath, "utf-8"));

  const employeeIds = new Set((await prisma.employee.findMany({ select: { id: true } })).map((e) => e.id));
  const teamIds = new Set((await prisma.team.findMany({ select: { id: true } })).map((t) => t.id));

  let created = 0;
  let skipped = 0;
  const skipReasons: Record<string, number> = {};

  const skip = (reason: string) => {
    skipReasons[reason] = (skipReasons[reason] ?? 0) + 1;
    skipped++;
  };

  for (const row of rows) {
    if (!employeeIds.has(row.employeeId)) {
      skip(`unknown employeeId: ${row.employeeId}`);
      continue;
    }
    if (!teamIds.has(row.teamId)) {
      skip(`unknown teamId: ${row.teamId}`);
      continue;
    }
    const assignorId = row.assignorId && employeeIds.has(row.assignorId) ? row.assignorId : null;

    await prisma.workUpdate.create({
      data: {
        employeeId: row.employeeId,
        date: new Date(row.date),
        project: row.project,
        teamId: row.teamId,
        section: row.section,
        module: row.module,
        feature: row.feature,
        task: row.task,
        description: row.description,
        assignorId,
        startDate: new Date(row.startDate),
        dueDate: new Date(row.dueDate),
        endDate: row.endDate ? new Date(row.endDate) : null,
        status: row.status,
        queueStatus: row.queueStatus,
        issues: row.issues,
        blockers: row.blockers,
        solutions: row.solutions,
        achievements: row.achievements,
        tomorrowPlan: row.tomorrowPlan,
        isDraft: row.isDraft,
        verificationStatus: row.verificationStatus,
        submittedAt: row.isDraft ? null : new Date(row.startDate),
      },
    });
    created++;
  }

  console.log(`Imported ${created} work updates, skipped ${skipped}.`);
  if (Object.keys(skipReasons).length > 0) {
    console.log("Skip reasons:", skipReasons);
  }
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
