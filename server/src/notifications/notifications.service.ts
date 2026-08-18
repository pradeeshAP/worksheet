import { ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import type { NotificationType } from "../common/domain-types";
import type { AuthenticatedUser } from "../auth/auth.types";

export interface CreateNotificationInput {
  type: NotificationType;
  title: string;
  body: string;
  actorId?: string;
  /** undefined/null = broadcast, visible to everyone. */
  recipientId?: string | null;
  href?: string;
}

/** Mirrors the settings page's NOTIFICATION_PREF_DEFAULTS — must be a true default for any key
 * a recipient's saved preferences hasn't overridden. */
const PREF_DEFAULTS: Record<string, boolean> = {
  reviewRequests: true,
  comments: true,
  mentions: true,
  taskUpdates: true,
  meetingReminders: true,
  deadlineReminders: true,
  weeklyDigest: false,
  productUpdates: true,
};

/** Only types a user can actually mute via Settings → Notifications are listed here; anything
 * absent (task verification, system messages, etc.) always sends regardless of preferences. */
const TYPE_PREF_KEY: Partial<Record<NotificationType, keyof typeof PREF_DEFAULTS>> = {
  comment_added: "comments",
  reply_added: "comments",
  remark_added: "reviewRequests",
  rework_requested: "reviewRequests",
  work_verified: "reviewRequests",
  deadline_reminder: "deadlineReminders",
  delayed_work: "deadlineReminders",
  event_reminder: "meetingReminders",
  meeting_reminder: "meetingReminders",
  task_assigned: "taskUpdates",
};

@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Used internally by other services (work-updates, jobs) to raise a notification. Silently
   * skipped if the recipient has muted this notification type in Settings. */
  async notify(input: CreateNotificationInput) {
    if (input.recipientId) {
      const prefKey = TYPE_PREF_KEY[input.type];
      if (prefKey) {
        const recipient = await this.prisma.employee.findUnique({
          where: { id: input.recipientId },
          select: { notificationPreferences: true },
        });
        const prefs = (recipient?.notificationPreferences ?? null) as Record<string, boolean> | null;
        const enabled = prefs?.[prefKey] ?? PREF_DEFAULTS[prefKey];
        if (!enabled) return null;
      }
    }
    return this.prisma.appNotification.create({
      data: {
        type: input.type,
        title: input.title,
        body: input.body,
        actorId: input.actorId,
        recipientId: input.recipientId ?? null,
        href: input.href,
      },
    });
  }

  /** Every Super Admin — used by the overdue-work job, which has no single "recipient". */
  async notifySuperAdmins(input: Omit<CreateNotificationInput, "recipientId">) {
    const admins = await this.prisma.employee.findMany({
      where: { role: "SUPER_ADMIN", status: "active" },
      select: { id: true },
    });
    await Promise.all(admins.map((a) => this.notify({ ...input, recipientId: a.id })));
  }

  findAllFor(actor: AuthenticatedUser) {
    return this.prisma.appNotification.findMany({
      where: { OR: [{ recipientId: actor.id }, { recipientId: null }] },
      orderBy: { createdAt: "desc" },
    });
  }

  async markRead(id: string, actor: AuthenticatedUser) {
    const notification = await this.assertVisible(id, actor);
    return this.prisma.appNotification.update({ where: { id: notification.id }, data: { read: true } });
  }

  async markAllRead(actor: AuthenticatedUser) {
    await this.prisma.appNotification.updateMany({
      where: { OR: [{ recipientId: actor.id }, { recipientId: null }] },
      data: { read: true },
    });
  }

  async remove(id: string, actor: AuthenticatedUser) {
    const notification = await this.assertVisible(id, actor);
    // Broadcasts (recipientId === null) are shared by every viewer — deleting one on someone
    // else's behalf would remove it for the whole company, so only a genuinely personal
    // notification can be deleted by its recipient.
    if (notification.recipientId !== actor.id) {
      throw new ForbiddenException("Broadcast notifications can't be deleted individually.");
    }
    await this.prisma.appNotification.delete({ where: { id: notification.id } });
  }

  private async assertVisible(id: string, actor: AuthenticatedUser) {
    const notification = await this.prisma.appNotification.findUnique({ where: { id } });
    if (!notification || (notification.recipientId !== null && notification.recipientId !== actor.id)) {
      throw new NotFoundException("Notification not found.");
    }
    return notification;
  }
}
