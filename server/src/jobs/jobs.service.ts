import { Injectable, Logger } from "@nestjs/common";
import { Cron, CronExpression } from "@nestjs/schedule";
import { PrismaService } from "../prisma/prisma.service";
import { NotificationsService } from "../notifications/notifications.service";
import { isOverdue } from "../common/overdue";

@Injectable()
export class JobsService {
  private readonly logger = new Logger("Jobs");

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService
  ) {}

  /** Flags any still-open work update whose due date is more than 3 days past, once per run. */
  @Cron(CronExpression.EVERY_HOUR)
  async flagOverdueWork() {
    const candidates = await this.prisma.workUpdate.findMany({
      where: { status: { not: "completed" } },
      select: { id: true, task: true, dueDate: true, employeeId: true },
    });

    const now = new Date();
    const overdue = candidates.filter((w) => isOverdue(w.dueDate, now));
    if (overdue.length === 0) return;

    await this.notifications.notifySuperAdmins({
      type: "delayed_work",
      title: "Overdue work updates",
      body: `${overdue.length} work update${overdue.length === 1 ? " is" : "s are"} more than 3 days overdue.`,
      href: "/work-updates",
    });

    this.logger.log(`Flagged ${overdue.length} overdue work update(s).`);
  }

  /** Notifies a task's assignee and assigner once, when the due date is within 24h or already passed. */
  @Cron(CronExpression.EVERY_HOUR)
  async flagNearingDeadlineTasks() {
    const horizon = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const candidates = await this.prisma.task.findMany({
      where: { status: { not: "completed" }, deadlineReminderSentAt: null, dueDate: { lte: horizon } },
      select: { id: true, featureName: true, dueDate: true, assigneeId: true, assignedById: true },
    });
    if (candidates.length === 0) return;

    await Promise.all(
      candidates.map(async (task) => {
        const dueLabel = task.dueDate.toISOString().slice(0, 10);
        const recipients = new Set([task.assigneeId, task.assignedById]);
        await Promise.all(
          [...recipients].map((recipientId) =>
            this.notifications.notify({
              type: "deadline_reminder",
              title: "Task deadline approaching",
              body: `"${task.featureName}" is due ${dueLabel}.`,
              recipientId,
              href: `/tasks?id=${task.id}`,
            })
          )
        );
      })
    );

    await this.prisma.task.updateMany({
      where: { id: { in: candidates.map((t) => t.id) } },
      data: { deadlineReminderSentAt: new Date() },
    });

    this.logger.log(`Sent deadline reminders for ${candidates.length} task(s).`);
  }

  /** Prunes expired activation/refresh tokens so the tables don't grow unbounded. */
  @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT)
  async cleanupExpiredTokens() {
    const now = new Date();
    const [activation, refresh] = await Promise.all([
      this.prisma.activationToken.deleteMany({ where: { expiresAt: { lt: now } } }),
      this.prisma.refreshToken.deleteMany({ where: { expiresAt: { lt: now } } }),
    ]);
    if (activation.count > 0 || refresh.count > 0) {
      this.logger.log(`Cleaned up ${activation.count} expired activation token(s), ${refresh.count} expired refresh token(s).`);
    }
  }
}
