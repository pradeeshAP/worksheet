import { ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { VisibilityContextService } from "../common/visibility-context.service";
import { NotificationsService } from "../notifications/notifications.service";
import { ActivitiesService } from "../activities/activities.service";
import { can } from "../common/permissions";
import { parseWorkbook, pick, cellString, parseCellDate, coerceEnum } from "../common/xlsx.util";
import type { AuthenticatedUser } from "../auth/auth.types";
import type { CreateWorkUpdateDto, UpdateWorkUpdateDto, AddCommentDto, AddRemarkDto } from "./dto/work-update.schemas";
import type { ReviewStatus, WorkStatus, QueueStatus } from "../common/domain-types";

export interface BulkImportResult {
  created: number;
  skipped: number;
  errors: { row: number; reason: string }[];
}

const WORK_STATUSES: WorkStatus[] = ["not_started", "in_progress", "blocked", "completed"];
const QUEUE_STATUSES: QueueStatus[] = ["backlog", "todo", "in_progress", "in_review", "done", "on_hold"];

const INCLUDE = {
  remarks: { orderBy: { createdAt: "asc" as const } },
  comments: { orderBy: { createdAt: "asc" as const } },
  attachments: { orderBy: { createdAt: "asc" as const } },
};

const REVIEW_ACTIVITY_LABEL: Record<ReviewStatus, string> = {
  approved: "approved",
  rejected: "rejected",
  needs_changes: "requested changes on",
  reviewed: "marked as reviewed",
  pending: "reset review on",
};

@Injectable()
export class WorkUpdatesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly visibility: VisibilityContextService,
    private readonly notifications: NotificationsService,
    private readonly activities: ActivitiesService
  ) {}

  private async assertVisible(id: string, actor: AuthenticatedUser) {
    const work = await this.prisma.workUpdate.findUnique({ where: { id }, include: INCLUDE });
    if (!work) throw new NotFoundException("Work update not found.");
    if (work.employeeId !== actor.id) {
      const viewableIds = await this.visibility.viewableIdsFor(actor);
      if (!viewableIds.has(work.employeeId)) throw new NotFoundException("Work update not found.");
    }
    return work;
  }

  /** Can `actor` edit/delete this specific work update (its owner, permission-gated) or an admin? */
  private canEditOwn(actor: AuthenticatedUser, employeeId: string, perm: "canEditOwnWork" | "canDeleteOwnWork"): boolean {
    if (actor.role === "SUPER_ADMIN") return true;
    return actor.id === employeeId && can(actor, perm);
  }

  async findAllVisibleTo(actor: AuthenticatedUser, employeeId?: string) {
    const viewableIds = await this.visibility.viewableIdsFor(actor);
    if (employeeId && !viewableIds.has(employeeId)) throw new NotFoundException("Employee not found.");
    return this.prisma.workUpdate.findMany({
      where: { employeeId: employeeId ? employeeId : { in: [...viewableIds] } },
      include: INCLUDE,
      orderBy: { date: "desc" },
    });
  }

  findOneVisibleTo(id: string, actor: AuthenticatedUser) {
    return this.assertVisible(id, actor);
  }

  async create(dto: CreateWorkUpdateDto, actor: AuthenticatedUser) {
    const employeeId = dto.employeeId && dto.employeeId !== actor.id ? dto.employeeId : actor.id;
    if (employeeId !== actor.id && actor.role !== "SUPER_ADMIN") {
      throw new ForbiddenException("You can only log work updates for yourself.");
    }
    if (employeeId === actor.id && !can(actor, "canEditOwnWork") && actor.role !== "SUPER_ADMIN") {
      throw new ForbiddenException("Missing required permission: canEditOwnWork");
    }

    const work = await this.prisma.workUpdate.create({
      data: {
        employeeId,
        date: new Date(dto.date),
        project: dto.project,
        teamId: dto.teamId,
        section: dto.section,
        module: dto.module,
        feature: dto.feature,
        task: dto.task,
        description: dto.description,
        assignorId: dto.assignorId ?? null,
        startDate: new Date(dto.startDate),
        dueDate: new Date(dto.dueDate),
        endDate: dto.endDate ? new Date(dto.endDate) : null,
        status: dto.status,
        queueStatus: dto.queueStatus,
        issues: dto.issues,
        blockers: dto.blockers,
        solutions: dto.solutions,
        achievements: dto.achievements,
        tomorrowPlan: dto.tomorrowPlan,
        isDraft: dto.isDraft,
        reviewStatus: "pending",
        verificationStatus: dto.isDraft ? "not_submitted" : "pending",
        submittedAt: dto.isDraft ? null : new Date(),
      },
      include: INCLUDE,
    });

    if (!dto.isDraft) {
      await this.activities.log(actor.id, "submitted a work update for", work.project, "work");
    }

    return work;
  }

  /** Create many work updates from an uploaded spreadsheet. Bad rows are skipped with a reason. */
  async bulkImport(buffer: Buffer, actor: AuthenticatedUser): Promise<BulkImportResult> {
    const isPrivileged = actor.role === "SUPER_ADMIN" || can(actor, "canReviewWork");
    if (!isPrivileged && !can(actor, "canEditOwnWork")) {
      throw new ForbiddenException("Missing required permission to import work updates.");
    }

    const rows = parseWorkbook(buffer);
    const employees = await this.prisma.employee.findMany({
      select: { id: true, name: true, email: true, employeeId: true, teamId: true },
    });
    const byKey = new Map<string, (typeof employees)[number]>();
    for (const e of employees) {
      byKey.set(e.email.toLowerCase(), e);
      byKey.set(e.employeeId.toLowerCase(), e);
      byKey.set(e.name.toLowerCase(), e);
    }
    const firstTeam = await this.prisma.team.findFirst({ select: { id: true } });

    const result: BulkImportResult = { created: 0, skipped: 0, errors: [] };
    let rowNum = 1;
    for (const row of rows) {
      rowNum++;
      const fail = (reason: string) => {
        result.skipped++;
        result.errors.push({ row: rowNum, reason });
      };

      // Non-privileged callers may only import their own updates, regardless of the sheet.
      const empKey = cellString(pick(row, "employee", "employeeemail", "email", "name")).toLowerCase();
      const emp = empKey ? byKey.get(empKey) : employees.find((e) => e.id === actor.id);
      if (empKey && !emp) {
        fail(`unknown employee: ${empKey}`);
        continue;
      }
      const target = emp ?? employees.find((e) => e.id === actor.id);
      if (!target) {
        fail("could not resolve employee");
        continue;
      }
      if (target.id !== actor.id && !isPrivileged) {
        fail("not allowed to import updates for another employee");
        continue;
      }

      const task = cellString(pick(row, "task", "title", "featurename", "feature"));
      if (!task) {
        fail("missing task");
        continue;
      }
      const date = parseCellDate(pick(row, "date", "logdate", "workdate")) ?? new Date();
      const startDate = parseCellDate(pick(row, "startdate", "start")) ?? date;
      const dueDate = parseCellDate(pick(row, "duedate", "due", "deadline")) ?? date;
      const endDate = parseCellDate(pick(row, "enddate", "end", "completedon"));
      const teamId = target.teamId ?? firstTeam?.id;
      if (!teamId) {
        fail("no team available for this employee");
        continue;
      }

      try {
        await this.prisma.workUpdate.create({
          data: {
            employeeId: target.id,
            date,
            project: cellString(pick(row, "project")) || "General",
            teamId,
            section: cellString(pick(row, "section")) || "—",
            module: cellString(pick(row, "module")) || "—",
            feature: cellString(pick(row, "feature", "featurecode")) || task,
            task,
            description: cellString(pick(row, "description", "details")),
            startDate,
            dueDate,
            endDate,
            status: coerceEnum(pick(row, "status"), WORK_STATUSES, "not_started"),
            queueStatus: coerceEnum(pick(row, "queuestatus", "queue"), QUEUE_STATUSES, "backlog"),
            issues: cellString(pick(row, "issues")),
            blockers: cellString(pick(row, "blockers")),
            solutions: cellString(pick(row, "solutions")),
            achievements: cellString(pick(row, "achievements")),
            tomorrowPlan: cellString(pick(row, "tomorrowplan", "plan", "nextplan")),
            isDraft: false,
            reviewStatus: "pending",
            verificationStatus: "pending",
            submittedAt: new Date(),
          },
        });
        result.created++;
      } catch (err) {
        fail(err instanceof Error ? err.message : "could not create work update");
      }
    }
    if (result.created > 0) {
      await this.activities.log(actor.id, `bulk-imported ${result.created} work updates`, "from a spreadsheet", "work");
    }
    return result;
  }

  async update(id: string, dto: UpdateWorkUpdateDto, actor: AuthenticatedUser) {
    const existing = await this.assertVisible(id, actor);
    if (!this.canEditOwn(actor, existing.employeeId, "canEditOwnWork")) {
      throw new ForbiddenException("You can't edit this work update.");
    }

    const justSubmitted = existing.isDraft && dto.isDraft === false;

    const work = await this.prisma.workUpdate.update({
      where: { id },
      data: {
        ...dto,
        date: dto.date ? new Date(dto.date) : undefined,
        startDate: dto.startDate ? new Date(dto.startDate) : undefined,
        dueDate: dto.dueDate ? new Date(dto.dueDate) : undefined,
        endDate: dto.endDate !== undefined ? (dto.endDate ? new Date(dto.endDate) : null) : undefined,
        verificationStatus: justSubmitted ? "pending" : undefined,
        submittedAt: justSubmitted ? new Date() : undefined,
      },
      include: INCLUDE,
    });

    return work;
  }

  async remove(id: string, actor: AuthenticatedUser) {
    const existing = await this.assertVisible(id, actor);
    if (!this.canEditOwn(actor, existing.employeeId, "canDeleteOwnWork")) {
      throw new ForbiddenException("You can't delete this work update.");
    }
    await this.prisma.workUpdate.delete({ where: { id } });
  }

  async addComment(workId: string, dto: AddCommentDto, actor: AuthenticatedUser) {
    const work = await this.assertVisible(workId, actor);
    if (!can(actor, "canComment") && actor.role !== "SUPER_ADMIN") {
      throw new ForbiddenException("Missing required permission: canComment");
    }

    const comment = await this.prisma.workComment.create({
      data: { workUpdateId: workId, authorId: actor.id, body: dto.body, parentId: dto.parentId ?? null, mentions: dto.mentions ?? [] },
    });

    if (work.employeeId !== actor.id) {
      await this.notifications.notify({
        type: dto.parentId ? "reply_added" : "comment_added",
        title: dto.parentId ? "New reply on your update" : "New comment on your update",
        body: `${actor.name}: "${dto.body}"`,
        actorId: actor.id,
        recipientId: work.employeeId,
        href: `/work-updates?id=${workId}`,
      });
    }

    await this.activities.log(actor.id, dto.parentId ? "replied in a thread on" : "commented on", "a work update", "comment");

    return comment;
  }

  async setReviewStatus(workId: string, status: ReviewStatus, actor: AuthenticatedUser) {
    const work = await this.assertVisible(workId, actor);
    const canManage = actor.role === "SUPER_ADMIN" || (await this.visibility.canManageTeamWorkOf(actor, work.employeeId));
    if (!canManage || (!can(actor, "canReviewWork") && actor.role !== "SUPER_ADMIN")) {
      throw new ForbiddenException("You can't review this work update.");
    }

    const updated = await this.prisma.workUpdate.update({ where: { id: workId }, data: { reviewStatus: status }, include: INCLUDE });
    await this.activities.log(actor.id, REVIEW_ACTIVITY_LABEL[status] ?? "reviewed", "a work update", "review");
    return updated;
  }

  async addRemark(workId: string, dto: AddRemarkDto, actor: AuthenticatedUser) {
    const work = await this.assertVisible(workId, actor);
    const canManage = actor.role === "SUPER_ADMIN" || (await this.visibility.canManageTeamWorkOf(actor, work.employeeId));
    if (!canManage) throw new ForbiddenException("Only this team's head or lead can add a remark.");

    const remark = await this.prisma.remark.create({
      data: { workUpdateId: workId, authorId: actor.id, type: dto.type, body: dto.body },
    });

    const patch =
      dto.type === "rework"
        ? {
            verificationStatus: "rework" as const,
            status: work.status === "completed" ? ("in_progress" as const) : work.status,
            queueStatus: "in_progress" as const,
            endDate: null,
          }
        : {};
    const updated = await this.prisma.workUpdate.update({ where: { id: workId }, data: patch, include: INCLUDE });

    await this.notifications.notify({
      type: dto.type === "rework" ? "rework_requested" : "remark_added",
      title: dto.type === "rework" ? "Rework requested on your update" : "New remark on your update",
      body: `${actor.name}: "${dto.body}"`,
      actorId: actor.id,
      recipientId: work.employeeId,
      href: `/work-updates?id=${workId}`,
    });
    await this.activities.log(actor.id, dto.type === "rework" ? "requested rework on" : "left a remark on", "a work update", "review");

    return { work: updated, remark };
  }

  async resolveRemark(workId: string, remarkId: string, actor: AuthenticatedUser) {
    const work = await this.assertVisible(workId, actor);
    const canManage = actor.role === "SUPER_ADMIN" || (await this.visibility.canManageTeamWorkOf(actor, work.employeeId));
    if (!canManage && work.employeeId !== actor.id) {
      throw new ForbiddenException("You can't resolve this remark.");
    }
    const remark = await this.prisma.remark.findUnique({ where: { id: remarkId } });
    if (!remark || remark.workUpdateId !== workId) throw new NotFoundException("Remark not found.");

    return this.prisma.remark.update({ where: { id: remarkId }, data: { resolved: true, resolvedAt: new Date() } });
  }

  async verifyWork(workId: string, actor: AuthenticatedUser) {
    const work = await this.assertVisible(workId, actor);
    const canManage = actor.role === "SUPER_ADMIN" || (await this.visibility.canManageTeamWorkOf(actor, work.employeeId));
    if (!canManage || (!can(actor, "canReviewWork") && actor.role !== "SUPER_ADMIN")) {
      throw new ForbiddenException("You can't verify this work update.");
    }

    const updated = await this.prisma.workUpdate.update({
      where: { id: workId },
      data: { verificationStatus: "verified", verifiedById: actor.id, verifiedAt: new Date(), queueStatus: "done" },
      include: INCLUDE,
    });

    await this.notifications.notify({
      type: "work_verified",
      title: "Your work was verified",
      body: `${actor.name} verified "${work.task}".`,
      actorId: actor.id,
      recipientId: work.employeeId,
      href: `/work-updates?id=${workId}`,
    });
    await this.activities.log(actor.id, "verified", "a work update", "review");

    return updated;
  }
}
