import { ForbiddenException, NotFoundException } from "@nestjs/common";
import { NotificationsService } from "./notifications.service";
import type { AuthenticatedUser } from "../auth/auth.types";
import { PrismaService } from "../prisma/prisma.service";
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
    appNotification: { create: jest.fn(), findMany: jest.fn(), findUnique: jest.fn(), update: jest.fn(), updateMany: jest.fn(), delete: jest.fn() },
    employee: { findMany: jest.fn(), findUnique: jest.fn() },
  };
  // No saved preferences by default → every notification type falls back to its default (enabled).
  prisma.employee.findUnique.mockResolvedValue(null);
  const service = new NotificationsService(mock<PrismaService>(prisma));
  return { service, prisma };
}

describe("NotificationsService", () => {
  describe("visibility (assertVisible, via markRead/remove)", () => {
    it("404s a personal notification addressed to someone else", async () => {
      const { service, prisma } = buildService();
      const stranger = actor({ id: "e_stranger" });
      prisma.appNotification.findUnique.mockResolvedValue({ id: "n1", recipientId: "e_owner" });

      await expect(service.markRead("n1", stranger)).rejects.toThrow(NotFoundException);
    });

    it("lets any authenticated user see/act on a broadcast notification (recipientId null)", async () => {
      const { service, prisma } = buildService();
      const anyone = actor({ id: "e_anyone" });
      prisma.appNotification.findUnique.mockResolvedValue({ id: "n1", recipientId: null });
      prisma.appNotification.update.mockResolvedValue({ id: "n1", read: true });

      await expect(service.markRead("n1", anyone)).resolves.toMatchObject({ read: true });
    });

    it("lets the actual recipient mark their own notification read", async () => {
      const { service, prisma } = buildService();
      const owner = actor({ id: "e_owner" });
      prisma.appNotification.findUnique.mockResolvedValue({ id: "n1", recipientId: "e_owner" });
      prisma.appNotification.update.mockResolvedValue({ id: "n1", read: true });

      await expect(service.markRead("n1", owner)).resolves.toMatchObject({ read: true });
    });
  });

  describe("remove — broadcast protection", () => {
    it("rejects deleting a broadcast notification even by its viewer", async () => {
      const { service, prisma } = buildService();
      const anyone = actor({ id: "e_anyone" });
      prisma.appNotification.findUnique.mockResolvedValue({ id: "n1", recipientId: null });

      await expect(service.remove("n1", anyone)).rejects.toThrow(ForbiddenException);
      expect(prisma.appNotification.delete).not.toHaveBeenCalled();
    });

    it("lets the recipient delete their own personal notification", async () => {
      const { service, prisma } = buildService();
      const owner = actor({ id: "e_owner" });
      prisma.appNotification.findUnique.mockResolvedValue({ id: "n1", recipientId: "e_owner" });

      await service.remove("n1", owner);

      expect(prisma.appNotification.delete).toHaveBeenCalledWith({ where: { id: "n1" } });
    });
  });

  describe("markAllRead / findAllFor scoping", () => {
    it("scopes markAllRead to the caller's own notifications plus broadcasts", async () => {
      const { service, prisma } = buildService();
      const caller = actor({ id: "e_actor" });

      await service.markAllRead(caller);

      expect(prisma.appNotification.updateMany).toHaveBeenCalledWith({
        where: { OR: [{ recipientId: "e_actor" }, { recipientId: null }] },
        data: { read: true },
      });
    });

    it("scopes findAllFor to the caller's own notifications plus broadcasts", () => {
      const { service, prisma } = buildService();
      const caller = actor({ id: "e_actor" });

      service.findAllFor(caller);

      expect(prisma.appNotification.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { OR: [{ recipientId: "e_actor" }, { recipientId: null }] } })
      );
    });
  });

  describe("notifySuperAdmins", () => {
    it("fans a single input out to every active SUPER_ADMIN as an individual notification", async () => {
      const { service, prisma } = buildService();
      prisma.employee.findMany.mockResolvedValue([{ id: "e_admin1" }, { id: "e_admin2" }]);
      prisma.appNotification.create.mockResolvedValue({ id: "n1" });

      await service.notifySuperAdmins({ type: "delayed_work", title: "Overdue", body: "3 items overdue" });

      expect(prisma.employee.findMany).toHaveBeenCalledWith({ where: { role: "SUPER_ADMIN", status: "active" }, select: { id: true } });
      expect(prisma.appNotification.create).toHaveBeenCalledTimes(2);
      expect(prisma.appNotification.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ recipientId: "e_admin1" }) }));
      expect(prisma.appNotification.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ recipientId: "e_admin2" }) }));
    });
  });
});
