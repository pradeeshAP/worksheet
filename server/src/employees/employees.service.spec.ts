import { ConflictException, ForbiddenException, NotFoundException } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { EmployeesService } from "./employees.service";
import type { AuthenticatedUser } from "../auth/auth.types";
import type { CreateEmployeeDto } from "./dto/create-employee.dto";
import type { UpdateEmployeeDto } from "./dto/update-employee.dto";
import { PrismaService } from "../prisma/prisma.service";
import { ActivationService } from "../activation/activation.service";
import { AuthService } from "../auth/auth.service";
import { VisibilityContextService } from "../common/visibility-context.service";
import { ActivitiesService } from "../activities/activities.service";
import { StorageService } from "../storage/storage.service";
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
    employee: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
  };
  const activation = { createInvite: jest.fn(), resendInvite: jest.fn() };
  const auth = { revokeAllSessions: jest.fn() };
  const visibility = {
    viewableIdsFor: jest.fn().mockResolvedValue(new Set(["e_actor", "e_self", "e_other", "e_admin", "e_manager", "e_target"])),
    canManageTeamWorkOf: jest.fn(),
  };
  const activities = { log: jest.fn() };

  const storage = { save: jest.fn(), read: jest.fn(), remove: jest.fn() };
  const service = new EmployeesService(
    mock<PrismaService>(prisma),
    mock<ActivationService>(activation),
    mock<AuthService>(auth),
    mock<VisibilityContextService>(visibility),
    mock<ActivitiesService>(activities),
    mock<StorageService>(storage)
  );
  return { service, prisma, activation, auth, visibility, activities, storage };
}

describe("EmployeesService", () => {
  describe("update — self-service field allowlist", () => {
    it("lets a non-privileged employee edit their own allowed fields", async () => {
      const { service, prisma } = buildService();
      const self = actor({ id: "e_self" });
      prisma.employee.findUnique.mockResolvedValue({ id: "e_self", status: "active" });
      prisma.employee.update.mockResolvedValue({ id: "e_self", status: "active", bio: "Updated" });

      await expect(service.update("e_self", mock<UpdateEmployeeDto>({ bio: "Updated" }), self)).resolves.toMatchObject({ bio: "Updated" });
      expect(prisma.employee.update).toHaveBeenCalled();
    });

    it("rejects a non-privileged employee editing a privileged field (role) on their own record", async () => {
      const { service, prisma } = buildService();
      const self = actor({ id: "e_self" });
      prisma.employee.findUnique.mockResolvedValue({ id: "e_self", status: "active" });

      await expect(service.update("e_self", mock<UpdateEmployeeDto>({ role: "SUPER_ADMIN" }), self)).rejects.toThrow(ForbiddenException);
      expect(prisma.employee.update).not.toHaveBeenCalled();
    });

    it("rejects a non-privileged employee editing someone else's record at all", async () => {
      const { service, prisma, visibility } = buildService();
      const self = actor({ id: "e_self" });
      visibility.viewableIdsFor.mockResolvedValue(new Set(["e_self", "e_other"]));
      prisma.employee.findUnique.mockResolvedValue({ id: "e_other", status: "active" });

      await expect(service.update("e_other", mock<UpdateEmployeeDto>({ bio: "Nope" }), self)).rejects.toThrow(ForbiddenException);
    });

    it("lets a SUPER_ADMIN edit any field on any employee", async () => {
      const { service, prisma } = buildService();
      const admin = actor({ id: "e_admin", role: "SUPER_ADMIN" });
      prisma.employee.findUnique.mockResolvedValue({ id: "e_other", status: "active" });
      prisma.employee.update.mockResolvedValue({ id: "e_other", role: "SUPER_ADMIN" });

      await expect(service.update("e_other", mock<UpdateEmployeeDto>({ role: "SUPER_ADMIN" }), admin)).resolves.toMatchObject({
        role: "SUPER_ADMIN",
      });
    });

    it("lets a manager (canManageEmployees) edit privileged fields without being SUPER_ADMIN", async () => {
      const { service, prisma } = buildService();
      const manager = actor({
        id: "e_manager",
        permissions: {
          canViewOtherEmployees: true,
          canEditOwnWork: true,
          canDeleteOwnWork: false,
          canUploadAttachments: true,
          canComment: true,
          canManageEmployees: true,
          canReviewWork: true,
          canManageAllTasks: false,
          canExportReports: false,
        },
      });
      prisma.employee.findUnique.mockResolvedValue({ id: "e_other", status: "active" });
      prisma.employee.update.mockResolvedValue({ id: "e_other", department: "Design" });

      await expect(service.update("e_other", mock<UpdateEmployeeDto>({ department: "Design" }), manager)).resolves.toMatchObject({
        department: "Design",
      });
    });
  });

  describe("update — nullable extended-profile fields", () => {
    it("passes an explicit null for emergencyContact through as Prisma.JsonNull, not a bare null", async () => {
      const { service, prisma } = buildService();
      const self = actor({ id: "e_self" });
      prisma.employee.findUnique.mockResolvedValue({ id: "e_self", status: "active" });
      prisma.employee.update.mockResolvedValue({ id: "e_self" });

      await service.update("e_self", mock<UpdateEmployeeDto>({ emergencyContact: null }), self);

      const callArg = prisma.employee.update.mock.calls[0][0];
      expect(callArg.data.emergencyContact).toBe(Prisma.JsonNull);
    });

    it("passes through explicit nulls for other nullable profile fields unchanged", async () => {
      const { service, prisma } = buildService();
      const self = actor({ id: "e_self" });
      prisma.employee.findUnique.mockResolvedValue({ id: "e_self", status: "active" });
      prisma.employee.update.mockResolvedValue({ id: "e_self" });

      await service.update("e_self", mock<UpdateEmployeeDto>({ bio: null, dateOfBirth: null }), self);

      const callArg = prisma.employee.update.mock.calls[0][0];
      expect(callArg.data.bio).toBeNull();
      expect(callArg.data.dateOfBirth).toBeNull();
    });
  });

  describe("update — session revocation on disable", () => {
    it("revokes all sessions when status moves off 'active'", async () => {
      const { service, prisma, auth } = buildService();
      const admin = actor({ id: "e_admin", role: "SUPER_ADMIN" });
      prisma.employee.findUnique.mockResolvedValue({ id: "e_target", status: "active" });
      prisma.employee.update.mockResolvedValue({ id: "e_target", status: "inactive" });

      await service.update("e_target", mock<UpdateEmployeeDto>({ status: "inactive" }), admin);

      expect(auth.revokeAllSessions).toHaveBeenCalledWith("e_target");
    });

    it("does not revoke sessions when status stays active", async () => {
      const { service, prisma, auth } = buildService();
      const admin = actor({ id: "e_admin", role: "SUPER_ADMIN" });
      prisma.employee.findUnique.mockResolvedValue({ id: "e_target", status: "active" });
      prisma.employee.update.mockResolvedValue({ id: "e_target", status: "active", bio: "x" });

      await service.update("e_target", mock<UpdateEmployeeDto>({ bio: "x" }), admin);

      expect(auth.revokeAllSessions).not.toHaveBeenCalled();
    });

    it("does not revoke sessions when the employee was already inactive", async () => {
      const { service, prisma, auth } = buildService();
      const admin = actor({ id: "e_admin", role: "SUPER_ADMIN" });
      prisma.employee.findUnique.mockResolvedValue({ id: "e_target", status: "inactive" });
      prisma.employee.update.mockResolvedValue({ id: "e_target", status: "inactive" });

      await service.update("e_target", mock<UpdateEmployeeDto>({ bio: "still inactive" }), admin);

      expect(auth.revokeAllSessions).not.toHaveBeenCalled();
    });
  });

  describe("create", () => {
    it("creates an invited employee and sends an invite when sendInvite is true", async () => {
      const { service, prisma, activation, activities } = buildService();
      const admin = actor({ id: "e_admin", role: "SUPER_ADMIN" });
      prisma.employee.create.mockResolvedValue({ id: "e_new", name: "New Hire", status: "invited" });

      const result = await service.create(mock<CreateEmployeeDto>({ name: "New Hire", email: "new@x.com", sendInvite: true }), admin);

      expect(result.status).toBe("invited");
      expect(activation.createInvite).toHaveBeenCalledWith("e_new", "e_admin");
      expect(activities.log).toHaveBeenCalled();
    });

    it("does not send an invite when sendInvite is false", async () => {
      const { service, prisma, activation } = buildService();
      const admin = actor({ id: "e_admin", role: "SUPER_ADMIN" });
      prisma.employee.create.mockResolvedValue({ id: "e_new", status: "active" });

      await service.create(mock<CreateEmployeeDto>({ name: "New Hire", email: "new@x.com", sendInvite: false, status: "active" }), admin);

      expect(activation.createInvite).not.toHaveBeenCalled();
    });

    it("translates a P2002 unique-constraint violation on email into a 409, not a raw 500", async () => {
      const { service, prisma } = buildService();
      const admin = actor({ id: "e_admin", role: "SUPER_ADMIN" });
      const err = new Prisma.PrismaClientKnownRequestError("Unique constraint failed", {
        code: "P2002",
        clientVersion: "6.5.0",
        meta: { target: ["email"] },
      });
      prisma.employee.create.mockRejectedValue(err);

      await expect(service.create(mock<CreateEmployeeDto>({ name: "Dup", email: "dup@x.com", sendInvite: true }), admin)).rejects.toThrow(
        ConflictException
      );
    });

    it("translates a P2002 violation on employeeId into a 409 with a distinct message", async () => {
      const { service, prisma } = buildService();
      const admin = actor({ id: "e_admin", role: "SUPER_ADMIN" });
      const err = new Prisma.PrismaClientKnownRequestError("Unique constraint failed", {
        code: "P2002",
        clientVersion: "6.5.0",
        meta: { target: ["employeeId"] },
      });
      prisma.employee.create.mockRejectedValue(err);

      await expect(
        service.create(mock<CreateEmployeeDto>({ employeeId: "DUP-1", name: "Dup", email: "x@x.com", sendInvite: true }), admin)
      ).rejects.toThrow("That employee ID is already in use.");
    });

    it("re-throws any non-P2002 error unchanged", async () => {
      const { service, prisma } = buildService();
      const admin = actor({ id: "e_admin", role: "SUPER_ADMIN" });
      prisma.employee.create.mockRejectedValue(new Error("connection reset"));

      await expect(service.create(mock<CreateEmployeeDto>({ name: "X", email: "x@x.com", sendInvite: true }), admin)).rejects.toThrow(
        "connection reset"
      );
    });
  });

  describe("remove", () => {
    it("prevents an actor from deleting their own account", async () => {
      const { service } = buildService();
      const self = actor({ id: "e_self", role: "SUPER_ADMIN" });
      await expect(service.remove("e_self", self)).rejects.toThrow(ForbiddenException);
    });

    it("revokes sessions and deletes the target employee", async () => {
      const { service, prisma, auth } = buildService();
      const admin = actor({ id: "e_admin", role: "SUPER_ADMIN" });
      prisma.employee.findUnique.mockResolvedValue({ id: "e_target" });

      await service.remove("e_target", admin);

      expect(auth.revokeAllSessions).toHaveBeenCalledWith("e_target");
      expect(prisma.employee.delete).toHaveBeenCalledWith({ where: { id: "e_target" } });
    });
  });

  describe("findOneVisibleTo", () => {
    it("404s when the target isn't in the caller's viewable set", async () => {
      const { service, prisma, visibility } = buildService();
      const self = actor({ id: "e_self" });
      visibility.viewableIdsFor.mockResolvedValue(new Set(["e_self"]));

      await expect(service.findOneVisibleTo("e_stranger", self)).rejects.toThrow(NotFoundException);
      expect(prisma.employee.findUnique).not.toHaveBeenCalled();
    });

    it("always allows an actor to view their own record without a visibility lookup", async () => {
      const { service, prisma, visibility } = buildService();
      const self = actor({ id: "e_self" });
      prisma.employee.findUnique.mockResolvedValue({ id: "e_self" });

      await expect(service.findOneVisibleTo("e_self", self)).resolves.toMatchObject({ id: "e_self" });
      expect(visibility.viewableIdsFor).not.toHaveBeenCalled();
    });
  });

  describe("resendInvite", () => {
    it("404s if the target isn't visible to the caller before ever touching activation", async () => {
      const { service, visibility, activation } = buildService();
      const self = actor({ id: "e_self" });
      visibility.viewableIdsFor.mockResolvedValue(new Set(["e_self"]));

      await expect(service.resendInvite("e_stranger", self)).rejects.toThrow(NotFoundException);
      expect(activation.resendInvite).not.toHaveBeenCalled();
    });
  });
});
