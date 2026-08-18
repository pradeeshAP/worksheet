import { ForbiddenException, NotFoundException } from "@nestjs/common";
import { CalendarService } from "./calendar.service";
import type { AuthenticatedUser } from "../auth/auth.types";
import type { CreateEventDto, UpdateEventDto } from "./dto/calendar-event.schemas";
import { PrismaService } from "../prisma/prisma.service";
import { ActivitiesService } from "../activities/activities.service";
import { mock } from "../test-utils/mock";

function actor(overrides: Partial<AuthenticatedUser> = {}): AuthenticatedUser {
  return {
    id: "e_actor",
    employeeId: "ASC-0000",
    email: "actor@ascendingsoftware.in",
    name: "Actor",
    role: "EMPLOYEE",
    status: "active",
    permissions: {
      canViewOtherEmployees: false,
      canEditOwnWork: true,
      canDeleteOwnWork: false,
      canUploadAttachments: true,
      canComment: true,
      canManageEmployees: false,
      canReviewWork: false,
      canManageAllTasks: false,
      canExportReports: false,
    },
    workVisibility: { scope: "self", employeeIds: [] },
    teamId: null,
    ...overrides,
  };
}

function buildService() {
  const prisma = {
    calendarEvent: { findMany: jest.fn(), findUnique: jest.fn(), create: jest.fn(), update: jest.fn(), delete: jest.fn() },
  };
  const activities = { log: jest.fn() };
  const service = new CalendarService(mock<PrismaService>(prisma), mock<ActivitiesService>(activities));
  return { service, prisma, activities };
}

const baseEvent = {
  id: "ev1",
  ownerId: "e_owner",
  attendees: [] as string[],
  category: "meeting",
  title: "Standup",
};

describe("CalendarService", () => {
  describe("visibility (assertVisible)", () => {
    it("404s an event the caller doesn't own, isn't invited to, and isn't a broadcast category", async () => {
      const { service, prisma } = buildService();
      const stranger = actor({ id: "e_stranger" });
      prisma.calendarEvent.findUnique.mockResolvedValue({ ...baseEvent });

      await expect(service.findOneVisibleTo("ev1", stranger)).rejects.toThrow(NotFoundException);
    });

    it("allows an invited attendee even though they don't own the event", async () => {
      const { service, prisma } = buildService();
      const attendee = actor({ id: "e_attendee" });
      prisma.calendarEvent.findUnique.mockResolvedValue({ ...baseEvent, attendees: ["e_attendee"] });

      await expect(service.findOneVisibleTo("ev1", attendee)).resolves.toMatchObject({ id: "ev1" });
    });

    it("allows anyone to see a broadcast-category event (company/holiday) regardless of ownership", async () => {
      const { service, prisma } = buildService();
      const anyone = actor({ id: "e_anyone" });
      prisma.calendarEvent.findUnique.mockResolvedValue({ ...baseEvent, category: "company" });

      await expect(service.findOneVisibleTo("ev1", anyone)).resolves.toMatchObject({ category: "company" });
    });

    it("404s (not 403) a nonexistent event id", async () => {
      const { service, prisma } = buildService();
      prisma.calendarEvent.findUnique.mockResolvedValue(null);

      await expect(service.findOneVisibleTo("missing", actor())).rejects.toThrow(NotFoundException);
    });
  });

  describe("update — ownership gate", () => {
    it("rejects a non-owner, non-admin from editing the event", async () => {
      const { service, prisma } = buildService();
      const attendee = actor({ id: "e_attendee" });
      prisma.calendarEvent.findUnique.mockResolvedValue({ ...baseEvent, attendees: ["e_attendee"] });

      await expect(service.update("ev1", mock<UpdateEventDto>({ title: "Hijacked" }), attendee)).rejects.toThrow(ForbiddenException);
    });

    it("lets the owner edit their own event", async () => {
      const { service, prisma } = buildService();
      const owner = actor({ id: "e_owner" });
      prisma.calendarEvent.findUnique.mockResolvedValue({ ...baseEvent });
      prisma.calendarEvent.update.mockResolvedValue({ ...baseEvent, title: "Renamed" });

      await expect(service.update("ev1", mock<UpdateEventDto>({ title: "Renamed" }), owner)).resolves.toMatchObject({ title: "Renamed" });
    });

    it("lets a SUPER_ADMIN edit any event even if they're not the owner", async () => {
      const { service, prisma } = buildService();
      const admin = actor({ id: "e_admin", role: "SUPER_ADMIN" });
      prisma.calendarEvent.findUnique.mockResolvedValue({ ...baseEvent });
      prisma.calendarEvent.update.mockResolvedValue({ ...baseEvent, title: "Admin edit" });

      await expect(service.update("ev1", mock<UpdateEventDto>({ title: "Admin edit" }), admin)).resolves.toMatchObject({
        title: "Admin edit",
      });
    });

    it("passes explicit nulls for location/description/reminderMinutes straight through to Prisma", async () => {
      const { service, prisma } = buildService();
      const owner = actor({ id: "e_owner" });
      prisma.calendarEvent.findUnique.mockResolvedValue({ ...baseEvent });
      prisma.calendarEvent.update.mockResolvedValue({ ...baseEvent });

      await service.update("ev1", mock<UpdateEventDto>({ location: null, description: null, reminderMinutes: null }), owner);

      const dataArg = prisma.calendarEvent.update.mock.calls[0][0].data;
      expect(dataArg.location).toBeNull();
      expect(dataArg.description).toBeNull();
      expect(dataArg.reminderMinutes).toBeNull();
    });
  });

  describe("remove — ownership gate", () => {
    it("rejects a non-owner, non-admin from deleting the event", async () => {
      const { service, prisma } = buildService();
      const attendee = actor({ id: "e_attendee" });
      prisma.calendarEvent.findUnique.mockResolvedValue({ ...baseEvent, attendees: ["e_attendee"] });

      await expect(service.remove("ev1", attendee)).rejects.toThrow(ForbiddenException);
      expect(prisma.calendarEvent.delete).not.toHaveBeenCalled();
    });

    it("lets the owner delete their own event", async () => {
      const { service, prisma } = buildService();
      const owner = actor({ id: "e_owner" });
      prisma.calendarEvent.findUnique.mockResolvedValue({ ...baseEvent });

      await service.remove("ev1", owner);

      expect(prisma.calendarEvent.delete).toHaveBeenCalledWith({ where: { id: "ev1" } });
    });
  });

  describe("create", () => {
    it("always attributes the new event to the caller as owner, defaults attendees to []", async () => {
      const { service, prisma, activities } = buildService();
      const caller = actor({ id: "e_actor" });
      prisma.calendarEvent.create.mockResolvedValue({ ...baseEvent, ownerId: "e_actor" });

      await service.create(
        mock<CreateEventDto>({ title: "Planning", category: "meeting", start: "2026-08-15T10:00:00.000Z", end: "2026-08-15T11:00:00.000Z" }),
        caller
      );

      const dataArg = prisma.calendarEvent.create.mock.calls[0][0].data;
      expect(dataArg.ownerId).toBe("e_actor");
      expect(dataArg.attendees).toEqual([]);
      expect(activities.log).toHaveBeenCalled();
    });
  });
});
