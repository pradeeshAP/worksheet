import { ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { ActivitiesService } from "../activities/activities.service";
import type { AuthenticatedUser } from "../auth/auth.types";
import type { CreateEventDto, UpdateEventDto } from "./dto/calendar-event.schemas";

/** Categories that are inherently shared, not personal — visible company-wide. */
const BROADCAST_CATEGORIES = ["company", "holiday"] as const;

@Injectable()
export class CalendarService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activities: ActivitiesService
  ) {}

  /** SUPER_ADMIN sees every event (matches their bypass in update()/remove()); everyone
   * else sees only what they own, are invited to, or a company-wide category (holidays,
   * company events). */
  findAllVisibleTo(actor: AuthenticatedUser) {
    return this.prisma.calendarEvent.findMany({
      where:
        actor.role === "SUPER_ADMIN"
          ? undefined
          : {
              OR: [
                { ownerId: actor.id },
                { attendees: { has: actor.id } },
                { category: { in: [...BROADCAST_CATEGORIES] } },
              ],
            },
      orderBy: { start: "asc" },
    });
  }

  private async assertVisible(id: string, actor: AuthenticatedUser) {
    const event = await this.prisma.calendarEvent.findUnique({ where: { id } });
    if (!event) throw new NotFoundException("Event not found.");
    // SUPER_ADMIN bypasses this the same way viewableIdsFor() does for every other
    // module — without it, the "SUPER_ADMIN can edit/delete any event" checks below in
    // update()/remove() would be unreachable dead code: an admin who isn't the owner or
    // an invited attendee of a private event would 404 right here, before ever reaching
    // that branch. Found while writing this service's first unit tests, not by inspection.
    const visible =
      actor.role === "SUPER_ADMIN" ||
      event.ownerId === actor.id ||
      event.attendees.includes(actor.id) ||
      (BROADCAST_CATEGORIES as readonly string[]).includes(event.category);
    if (!visible) throw new NotFoundException("Event not found.");
    return event;
  }

  findOneVisibleTo(id: string, actor: AuthenticatedUser) {
    return this.assertVisible(id, actor);
  }

  async create(dto: CreateEventDto, actor: AuthenticatedUser) {
    const event = await this.prisma.calendarEvent.create({
      data: {
        title: dto.title,
        category: dto.category,
        start: new Date(dto.start),
        end: new Date(dto.end),
        allDay: dto.allDay,
        location: dto.location,
        description: dto.description,
        attendees: dto.attendees ?? [],
        ownerId: actor.id,
        reminderMinutes: dto.reminderMinutes,
        recurrence: dto.recurrence,
      },
    });
    await this.activities.log(actor.id, "created event", event.title, "event");
    return event;
  }

  async update(id: string, dto: UpdateEventDto, actor: AuthenticatedUser) {
    const existing = await this.assertVisible(id, actor);
    if (existing.ownerId !== actor.id && actor.role !== "SUPER_ADMIN") {
      throw new ForbiddenException("Only the event owner can edit it.");
    }
    return this.prisma.calendarEvent.update({
      where: { id },
      data: {
        ...dto,
        start: dto.start ? new Date(dto.start) : undefined,
        end: dto.end ? new Date(dto.end) : undefined,
      },
    });
  }

  async remove(id: string, actor: AuthenticatedUser) {
    const existing = await this.assertVisible(id, actor);
    if (existing.ownerId !== actor.id && actor.role !== "SUPER_ADMIN") {
      throw new ForbiddenException("Only the event owner can delete it.");
    }
    await this.prisma.calendarEvent.delete({ where: { id } });
  }
}
