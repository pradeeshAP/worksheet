import { ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { NotificationsService } from "../notifications/notifications.service";
import { ActivitiesService } from "../activities/activities.service";
import { can } from "../common/permissions";
import { ASSIGNEE_EDITABLE_TASK_FIELDS } from "./dto/task.schemas";
import { parseWorkbook, pick, cellString, parseCellDate, coerceEnum } from "../common/xlsx.util";
import type { AuthenticatedUser } from "../auth/auth.types";
import type { ReviewStatus, WorkStatus, QueueStatus } from "../common/domain-types";

export interface BulkImportResult {
  created: number;
  skipped: number;
  errors: { row: number; reason: string }[];
}

const WORK_STATUSES: WorkStatus[] = ["not_started", "in_progress", "blocked", "completed"];
const QUEUE_STATUSES: QueueStatus[] = ["backlog", "todo", "in_progress", "in_review", "done", "on_hold"];
const TASK_PRIORITIES = ["low", "medium", "high"] as const;
import type { AddTaskCommentDto, CreateTaskDto, UpdateTaskDto } from "./dto/task.schemas";

/** "CTO and leads" in practice: SUPER_ADMIN, or anyone granted canReviewWork — matches the real
 * team's permission setup (Firstlin, Sivan, Goldwin, Ramya all have canReviewWork: true). */
function canAssignTasks(actor: AuthenticatedUser): boolean {
  return actor.role === "SUPER_ADMIN" || can(actor, "canReviewWork");
}

/** Who may edit / verify / review a given task: the SUPER_ADMIN, the person who assigned it, or
 * anyone granted the delegated `canManageAllTasks` access flag. */
function canManageTask(actor: AuthenticatedUser, task: { assignedById: string }): boolean {
  return actor.role === "SUPER_ADMIN" || task.assignedById === actor.id || can(actor, "canManageAllTasks");
}

const REVIEW_ACTIVITY_LABEL: Record<ReviewStatus, string> = {
  pending: "reset the review on",
  approved: "approved",
  needs_changes: "requested changes on",
  rejected: "rejected",
  reviewed: "marked reviewed",
};

/** Minimal identity fields, safe to expose regardless of the viewer's org-visibility
 * scope — a task's assignee/assigner/verifier must always be nameable by its participants,
 * even when the general employee directory hides that person from them. */
const PARTICIPANT_SELECT = { id: true, name: true, designation: true, avatar: true } as const;
const TASK_INCLUDE = {
  assignee: { select: PARTICIPANT_SELECT },
  assignedBy: { select: PARTICIPANT_SELECT },
  verifier: { select: PARTICIPANT_SELECT },
  comments: { orderBy: { createdAt: "asc" as const } },
} as const;

@Injectable()
export class TasksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly activities: ActivitiesService
  ) {}

  private async assertVisible(id: string, actor: AuthenticatedUser) {
    const task = await this.prisma.task.findUnique({ where: { id }, include: TASK_INCLUDE });
    if (!task) throw new NotFoundException("Task not found.");
    const visible = actor.role === "SUPER_ADMIN" || task.assigneeId === actor.id || task.assignedById === actor.id;
    if (!visible) throw new NotFoundException("Task not found.");
    return task;
  }

  /** Everything the caller either assigned to someone else or was assigned themselves — one unified feed. */
  findAllVisibleTo(actor: AuthenticatedUser) {
    return this.prisma.task.findMany({
      where: actor.role === "SUPER_ADMIN" ? undefined : { OR: [{ assigneeId: actor.id }, { assignedById: actor.id }] },
      orderBy: { dueDate: "asc" },
      include: TASK_INCLUDE,
    });
  }

  findOneVisibleTo(id: string, actor: AuthenticatedUser) {
    return this.assertVisible(id, actor);
  }

  async create(dto: CreateTaskDto, actor: AuthenticatedUser) {
    if (!canAssignTasks(actor)) {
      throw new ForbiddenException("Only the CTO or a team lead can assign tasks.");
    }
    const assignee = await this.prisma.employee.findUnique({ where: { id: dto.assigneeId } });
    if (!assignee) throw new NotFoundException("Assignee not found.");

    const task = await this.prisma.task.create({
      data: {
        assignedById: actor.id,
        assigneeId: dto.assigneeId,
        project: dto.project,
        section: dto.section,
        module: dto.module,
        feature: dto.feature,
        featureName: dto.featureName,
        startDate: new Date(dto.startDate),
        dueDate: new Date(dto.dueDate),
        endDate: dto.endDate ? new Date(dto.endDate) : null,
        status: dto.status,
        queueStatus: dto.queueStatus,
        priority: dto.priority,
        remarks: dto.remarks,
        blockers: dto.blockers,
      },
      include: TASK_INCLUDE,
    });

    await this.notifications.notify({
      type: "task_assigned",
      title: "You've been assigned a new task",
      body: `${actor.name} assigned you "${task.featureName}", due ${task.dueDate.toISOString().slice(0, 10)}.`,
      actorId: actor.id,
      recipientId: task.assigneeId,
      href: `/tasks?id=${task.id}`,
    });
    await this.activities.log(actor.id, "assigned a task to", assignee.name, "work");

    return task;
  }

  async update(id: string, dto: UpdateTaskDto, actor: AuthenticatedUser) {
    const existing = await this.assertVisible(id, actor);
    const isManager = canManageTask(actor, existing);
    const isAssignee = existing.assigneeId === actor.id;

    if (!isManager && !isAssignee) {
      throw new ForbiddenException("You can't edit this task.");
    }
    if (!isManager && isAssignee) {
      const disallowed = Object.keys(dto).filter((key) => !ASSIGNEE_EDITABLE_TASK_FIELDS.has(key as keyof UpdateTaskDto));
      if (disallowed.length > 0) {
        throw new ForbiddenException(`You can only update: ${[...ASSIGNEE_EDITABLE_TASK_FIELDS].join(", ")}`);
      }
      // An assignee may submit for review ("pending") but never mark their own task verified.
      if (dto.verificationStatus !== undefined && dto.verificationStatus !== "pending") {
        throw new ForbiddenException("You can only submit a task for review; a lead verifies it.");
      }
    }

    const statusChangedByAssignee = isAssignee && !isManager && dto.status !== undefined && dto.status !== existing.status;
    const submittedForReview =
      isAssignee && !isManager && dto.verificationStatus === "pending" && existing.verificationStatus !== "pending";

    const task = await this.prisma.task.update({
      where: { id },
      data: {
        ...dto,
        endDate: dto.endDate !== undefined ? (dto.endDate ? new Date(dto.endDate) : null) : undefined,
      },
      include: TASK_INCLUDE,
    });

    if (submittedForReview) {
      await this.notifications.notify({
        type: "review_request",
        title: "A task was submitted for review",
        body: `${actor.name} submitted "${task.featureName}" for your review.`,
        actorId: actor.id,
        recipientId: task.assignedById,
        href: `/tasks?id=${task.id}`,
      });
    } else if (statusChangedByAssignee) {
      await this.notifications.notify({
        type: "task_assigned",
        title: "Task status updated",
        body: `${actor.name} moved "${task.featureName}" to ${task.status.replace("_", " ")}.`,
        actorId: actor.id,
        recipientId: task.assignedById,
        href: `/tasks?id=${task.id}`,
      });
    }

    return task;
  }

  /** Create many tasks from an uploaded spreadsheet. Bad rows are skipped with a reason, never aborting the batch. */
  async bulkImport(buffer: Buffer, actor: AuthenticatedUser): Promise<BulkImportResult> {
    if (!canAssignTasks(actor)) {
      throw new ForbiddenException("Only the CTO or a team lead can import tasks.");
    }
    const rows = parseWorkbook(buffer);
    const employees = await this.prisma.employee.findMany({ select: { id: true, name: true, email: true, employeeId: true } });
    const byKey = new Map<string, string>();
    for (const e of employees) {
      byKey.set(e.email.toLowerCase(), e.id);
      byKey.set(e.employeeId.toLowerCase(), e.id);
      byKey.set(e.name.toLowerCase(), e.id);
    }

    const result: BulkImportResult = { created: 0, skipped: 0, errors: [] };
    let rowNum = 1; // header is row 1; first data row is 2
    for (const row of rows) {
      rowNum++;
      const fail = (reason: string) => {
        result.skipped++;
        result.errors.push({ row: rowNum, reason });
      };

      const assigneeKey = cellString(pick(row, "assignee", "assigneeemail", "employee", "email", "assignedto")).toLowerCase();
      const assigneeId = byKey.get(assigneeKey);
      if (!assigneeKey) {
        fail("missing assignee");
        continue;
      }
      if (!assigneeId) {
        fail(`unknown assignee: ${assigneeKey}`);
        continue;
      }

      const featureName = cellString(pick(row, "featurename", "feature", "title", "task"));
      if (!featureName) {
        fail("missing feature name");
        continue;
      }
      const startDate = parseCellDate(pick(row, "startdate", "start")) ?? new Date();
      const dueDate = parseCellDate(pick(row, "duedate", "due", "deadline"));
      if (!dueDate) {
        fail("missing or invalid due date");
        continue;
      }
      const endDate = parseCellDate(pick(row, "enddate", "end", "completedon"));

      try {
        await this.prisma.task.create({
          data: {
            assignedById: actor.id,
            assigneeId,
            project: cellString(pick(row, "project")) || "General",
            section: cellString(pick(row, "section")) || "—",
            module: cellString(pick(row, "module")) || "—",
            feature: cellString(pick(row, "feature", "featurecode")) || featureName,
            featureName,
            startDate,
            dueDate,
            endDate,
            status: coerceEnum(pick(row, "status"), WORK_STATUSES, "not_started"),
            queueStatus: coerceEnum(pick(row, "queuestatus", "queue"), QUEUE_STATUSES, "backlog"),
            priority: coerceEnum(pick(row, "priority"), TASK_PRIORITIES, "medium"),
            remarks: cellString(pick(row, "remarks", "notes")),
            blockers: cellString(pick(row, "blockers")),
          },
        });
        result.created++;
      } catch (err) {
        fail(err instanceof Error ? err.message : "could not create task");
      }
    }
    if (result.created > 0) {
      await this.activities.log(actor.id, `bulk-imported ${result.created} tasks`, "from a spreadsheet", "work");
    }
    return result;
  }

  async setReviewStatus(id: string, status: ReviewStatus, actor: AuthenticatedUser) {
    const existing = await this.assertVisible(id, actor);
    if (!canManageTask(actor, existing) || (!can(actor, "canReviewWork") && actor.role !== "SUPER_ADMIN")) {
      throw new ForbiddenException("You can't review this task.");
    }

    const task = await this.prisma.task.update({ where: { id }, data: { reviewStatus: status }, include: TASK_INCLUDE });
    await this.notifications.notify({
      type: "review_request",
      title: `Your task was ${status.replace("_", " ")}`,
      body: `${actor.name} ${REVIEW_ACTIVITY_LABEL[status]} "${task.featureName}".`,
      actorId: actor.id,
      recipientId: task.assigneeId,
      href: `/tasks?id=${task.id}`,
    });
    await this.activities.log(actor.id, REVIEW_ACTIVITY_LABEL[status] ?? "reviewed", "a task", "review");
    return task;
  }

  async remove(id: string, actor: AuthenticatedUser) {
    const existing = await this.assertVisible(id, actor);
    if (!canManageTask(actor, existing)) {
      throw new ForbiddenException("Only the person who assigned this task can delete it.");
    }
    await this.prisma.task.delete({ where: { id } });
  }

  async addComment(id: string, dto: AddTaskCommentDto, actor: AuthenticatedUser) {
    const task = await this.assertVisible(id, actor);
    if (!can(actor, "canComment") && actor.role !== "SUPER_ADMIN") {
      throw new ForbiddenException("Missing required permission: canComment");
    }

    const comment = await this.prisma.taskComment.create({
      data: { taskId: id, authorId: actor.id, body: dto.body, parentId: dto.parentId ?? null, mentions: dto.mentions ?? [] },
    });

    const recipients = new Set([task.assigneeId, task.assignedById]);
    recipients.delete(actor.id);
    await Promise.all(
      [...recipients].map((recipientId) =>
        this.notifications.notify({
          type: dto.parentId ? "reply_added" : "comment_added",
          title: dto.parentId ? "New reply on a task" : "New comment on a task",
          body: `${actor.name}: "${dto.body}"`,
          actorId: actor.id,
          recipientId,
          href: `/tasks?id=${id}`,
        })
      )
    );

    await this.activities.log(actor.id, dto.parentId ? "replied in a thread on" : "commented on", "a task", "comment");

    return comment;
  }

  async verify(id: string, actor: AuthenticatedUser) {
    const existing = await this.assertVisible(id, actor);
    if (!canManageTask(actor, existing) || (!can(actor, "canReviewWork") && actor.role !== "SUPER_ADMIN")) {
      throw new ForbiddenException("Only the CTO or a team lead can verify tasks.");
    }
    const task = await this.prisma.task.update({
      where: { id },
      data: { verificationStatus: "verified", verifiedById: actor.id, verifiedAt: new Date(), queueStatus: "done" },
      include: TASK_INCLUDE,
    });
    await this.notifications.notify({
      type: "work_verified",
      title: "Your task was verified",
      body: `${actor.name} verified "${task.featureName}".`,
      actorId: actor.id,
      recipientId: existing.assigneeId,
      href: `/tasks?id=${task.id}`,
    });
    return task;
  }
}
