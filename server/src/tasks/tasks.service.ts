import { ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { NotificationsService } from "../notifications/notifications.service";
import { ActivitiesService } from "../activities/activities.service";
import { can } from "../common/permissions";
import { ASSIGNEE_EDITABLE_TASK_FIELDS } from "./dto/task.schemas";
import type { AuthenticatedUser } from "../auth/auth.types";
import type { AddTaskCommentDto, CreateTaskDto, UpdateTaskDto } from "./dto/task.schemas";

/** "CTO and leads" in practice: SUPER_ADMIN, or anyone granted canReviewWork — matches the real
 * team's permission setup (Firstlin, Sivan, Goldwin, Ramya all have canReviewWork: true). */
function canAssignTasks(actor: AuthenticatedUser): boolean {
  return actor.role === "SUPER_ADMIN" || can(actor, "canReviewWork");
}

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
    const isManager = actor.role === "SUPER_ADMIN" || existing.assignedById === actor.id;
    const isAssignee = existing.assigneeId === actor.id;

    if (!isManager && !isAssignee) {
      throw new ForbiddenException("You can't edit this task.");
    }
    if (!isManager && isAssignee) {
      const disallowed = Object.keys(dto).filter((key) => !ASSIGNEE_EDITABLE_TASK_FIELDS.has(key as keyof UpdateTaskDto));
      if (disallowed.length > 0) {
        throw new ForbiddenException(`You can only update: ${[...ASSIGNEE_EDITABLE_TASK_FIELDS].join(", ")}`);
      }
    }

    const statusChangedByAssignee = isAssignee && !isManager && dto.status !== undefined && dto.status !== existing.status;

    const task = await this.prisma.task.update({
      where: { id },
      data: {
        ...dto,
        endDate: dto.endDate !== undefined ? (dto.endDate ? new Date(dto.endDate) : null) : undefined,
      },
      include: TASK_INCLUDE,
    });

    if (statusChangedByAssignee) {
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

  async remove(id: string, actor: AuthenticatedUser) {
    const existing = await this.assertVisible(id, actor);
    if (actor.role !== "SUPER_ADMIN" && existing.assignedById !== actor.id) {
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
    if (!canAssignTasks(actor)) {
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
