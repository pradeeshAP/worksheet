import { ForbiddenException, NotFoundException } from "@nestjs/common";
import { WorkUpdatesService } from "./work-updates.service";
import type { AuthenticatedUser } from "../auth/auth.types";
import type { CreateWorkUpdateDto, UpdateWorkUpdateDto, AddCommentDto, AddRemarkDto } from "./dto/work-update.schemas";
import { PrismaService } from "../prisma/prisma.service";
import { VisibilityContextService } from "../common/visibility-context.service";
import { NotificationsService } from "../notifications/notifications.service";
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
      canDeleteOwnWork: true,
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
    workUpdate: { findUnique: jest.fn(), findMany: jest.fn(), create: jest.fn(), update: jest.fn(), delete: jest.fn() },
    workComment: { create: jest.fn() },
    remark: { create: jest.fn(), findUnique: jest.fn(), update: jest.fn() },
  };
  const visibility = {
    viewableIdsFor: jest.fn().mockResolvedValue(new Set(["e_actor", "e_owner", "e_other"])),
    canManageTeamWorkOf: jest.fn().mockResolvedValue(false),
  };
  const notifications = { notify: jest.fn() };
  const activities = { log: jest.fn() };

  const service = new WorkUpdatesService(
    mock<PrismaService>(prisma),
    mock<VisibilityContextService>(visibility),
    mock<NotificationsService>(notifications),
    mock<ActivitiesService>(activities)
  );
  return { service, prisma, visibility, notifications, activities };
}

const baseWork = {
  id: "w1",
  employeeId: "e_owner",
  status: "in_progress",
  task: "Implement login",
  remarks: [],
  comments: [],
  attachments: [],
};

describe("WorkUpdatesService", () => {
  describe("visibility gate (assertVisible)", () => {
    it("404s a work update outside the caller's viewable set", async () => {
      const { service, prisma, visibility } = buildService();
      const caller = actor({ id: "e_stranger" });
      visibility.viewableIdsFor.mockResolvedValue(new Set(["e_stranger"]));
      prisma.workUpdate.findUnique.mockResolvedValue({ ...baseWork, employeeId: "e_owner" });

      await expect(service.findOneVisibleTo("w1", caller)).rejects.toThrow(NotFoundException);
    });

    it("always lets the owner see their own work update without a visibility lookup", async () => {
      const { service, prisma, visibility } = buildService();
      const owner = actor({ id: "e_owner" });
      prisma.workUpdate.findUnique.mockResolvedValue({ ...baseWork, employeeId: "e_owner" });

      await expect(service.findOneVisibleTo("w1", owner)).resolves.toMatchObject({ id: "w1" });
      expect(visibility.viewableIdsFor).not.toHaveBeenCalled();
    });
  });

  describe("create", () => {
    it("attributes the work update to the caller when no employeeId is given", async () => {
      const { service, prisma } = buildService();
      const caller = actor({ id: "e_actor" });
      prisma.workUpdate.create.mockResolvedValue({ ...baseWork, employeeId: "e_actor" });

      await service.create(mock<CreateWorkUpdateDto>({ date: "2026-08-14", startDate: "2026-08-14", dueDate: "2026-08-15", isDraft: false }), caller);

      const dataArg = prisma.workUpdate.create.mock.calls[0][0].data;
      expect(dataArg.employeeId).toBe("e_actor");
    });

    it("rejects a non-admin trying to log work on someone else's behalf", async () => {
      const { service } = buildService();
      const caller = actor({ id: "e_actor" });

      await expect(
        service.create(mock<CreateWorkUpdateDto>({ employeeId: "e_other", date: "2026-08-14", startDate: "2026-08-14", dueDate: "2026-08-15", isDraft: false }), caller)
      ).rejects.toThrow(ForbiddenException);
    });

    it("lets a SUPER_ADMIN log work on someone else's behalf", async () => {
      const { service, prisma } = buildService();
      const admin = actor({ id: "e_admin", role: "SUPER_ADMIN" });
      prisma.workUpdate.create.mockResolvedValue({ ...baseWork, employeeId: "e_other" });

      await service.create(
        mock<CreateWorkUpdateDto>({ employeeId: "e_other", date: "2026-08-14", startDate: "2026-08-14", dueDate: "2026-08-15", isDraft: false }),
        admin
      );

      expect(prisma.workUpdate.create.mock.calls[0][0].data.employeeId).toBe("e_other");
    });

    it("rejects an employee without canEditOwnWork from logging their own work", async () => {
      const { service } = buildService();
      const caller = actor({
        id: "e_actor",
        permissions: {
          canViewOtherEmployees: false,
          canEditOwnWork: false,
          canDeleteOwnWork: false,
          canUploadAttachments: true,
          canComment: true,
          canManageEmployees: false,
          canReviewWork: false,
          canManageAllTasks: false,
          canExportReports: false,
        },
      });

      await expect(
        service.create(mock<CreateWorkUpdateDto>({ date: "2026-08-14", startDate: "2026-08-14", dueDate: "2026-08-15", isDraft: false }), caller)
      ).rejects.toThrow(ForbiddenException);
    });

    it("does not log an activity entry for a draft", async () => {
      const { service, prisma, activities } = buildService();
      const caller = actor({ id: "e_actor" });
      prisma.workUpdate.create.mockResolvedValue({ ...baseWork, employeeId: "e_actor" });

      await service.create(mock<CreateWorkUpdateDto>({ date: "2026-08-14", startDate: "2026-08-14", dueDate: "2026-08-15", isDraft: true }), caller);

      expect(activities.log).not.toHaveBeenCalled();
    });
  });

  describe("update — edit permission", () => {
    it("lets the owner edit their own work update when canEditOwnWork is set", async () => {
      const { service, prisma } = buildService();
      const owner = actor({ id: "e_owner" });
      prisma.workUpdate.findUnique.mockResolvedValue({ ...baseWork });
      prisma.workUpdate.update.mockResolvedValue({ ...baseWork, task: "Updated" });

      await expect(service.update("w1", mock<UpdateWorkUpdateDto>({ task: "Updated" }), owner)).resolves.toMatchObject({ task: "Updated" });
    });

    it("rejects a different employee (not admin, not owner) from editing it", async () => {
      const { service, prisma } = buildService();
      const stranger = actor({ id: "e_other" });
      prisma.workUpdate.findUnique.mockResolvedValue({ ...baseWork });

      await expect(service.update("w1", mock<UpdateWorkUpdateDto>({ task: "Hacked" }), stranger)).rejects.toThrow(ForbiddenException);
    });

    it("sets verificationStatus back to pending and stamps submittedAt when a draft is just submitted", async () => {
      const { service, prisma } = buildService();
      const owner = actor({ id: "e_owner" });
      prisma.workUpdate.findUnique.mockResolvedValue({ ...baseWork, isDraft: true });
      prisma.workUpdate.update.mockResolvedValue({ ...baseWork, isDraft: false });

      await service.update("w1", mock<UpdateWorkUpdateDto>({ isDraft: false }), owner);

      const dataArg = prisma.workUpdate.update.mock.calls[0][0].data;
      expect(dataArg.verificationStatus).toBe("pending");
      expect(dataArg.submittedAt).toBeInstanceOf(Date);
    });

    it("leaves verificationStatus untouched on a normal (non-submit) edit", async () => {
      const { service, prisma } = buildService();
      const owner = actor({ id: "e_owner" });
      prisma.workUpdate.findUnique.mockResolvedValue({ ...baseWork, isDraft: false });
      prisma.workUpdate.update.mockResolvedValue({ ...baseWork });

      await service.update("w1", mock<UpdateWorkUpdateDto>({ task: "Tweak" }), owner);

      const dataArg = prisma.workUpdate.update.mock.calls[0][0].data;
      expect(dataArg.verificationStatus).toBeUndefined();
      expect(dataArg.submittedAt).toBeUndefined();
    });
  });

  describe("remove — delete permission", () => {
    it("rejects an owner without canDeleteOwnWork", async () => {
      const { service, prisma } = buildService();
      const owner = actor({
        id: "e_owner",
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
      });
      prisma.workUpdate.findUnique.mockResolvedValue({ ...baseWork });

      await expect(service.remove("w1", owner)).rejects.toThrow(ForbiddenException);
      expect(prisma.workUpdate.delete).not.toHaveBeenCalled();
    });

    it("lets a SUPER_ADMIN delete any work update", async () => {
      const { service, prisma } = buildService();
      const admin = actor({ id: "e_admin", role: "SUPER_ADMIN" });
      prisma.workUpdate.findUnique.mockResolvedValue({ ...baseWork });

      await service.remove("w1", admin);

      expect(prisma.workUpdate.delete).toHaveBeenCalledWith({ where: { id: "w1" } });
    });
  });

  describe("addRemark — the rework rule", () => {
    it("flips a completed work update back to in_progress and clears endDate on a rework remark", async () => {
      const { service, prisma, visibility } = buildService();
      const lead = actor({ id: "e_lead" });
      visibility.canManageTeamWorkOf.mockResolvedValue(true);
      prisma.workUpdate.findUnique.mockResolvedValue({ ...baseWork, status: "completed" });
      prisma.remark.create.mockResolvedValue({ id: "r1", type: "rework" });
      prisma.workUpdate.update.mockResolvedValue({ ...baseWork, status: "in_progress", verificationStatus: "rework" });

      await service.addRemark("w1", mock<AddRemarkDto>({ type: "rework", body: "Fix this" }), lead);

      const dataArg = prisma.workUpdate.update.mock.calls[0][0].data;
      expect(dataArg.status).toBe("in_progress");
      expect(dataArg.verificationStatus).toBe("rework");
      expect(dataArg.endDate).toBeNull();
    });

    it("leaves status alone when the work wasn't completed yet", async () => {
      const { service, prisma, visibility } = buildService();
      const lead = actor({ id: "e_lead" });
      visibility.canManageTeamWorkOf.mockResolvedValue(true);
      prisma.workUpdate.findUnique.mockResolvedValue({ ...baseWork, status: "blocked" });
      prisma.remark.create.mockResolvedValue({ id: "r1", type: "rework" });
      prisma.workUpdate.update.mockResolvedValue({ ...baseWork });

      await service.addRemark("w1", mock<AddRemarkDto>({ type: "rework", body: "Fix this" }), lead);

      expect(prisma.workUpdate.update.mock.calls[0][0].data.status).toBe("blocked");
    });

    it("does not touch status/verificationStatus for a plain remark (not rework)", async () => {
      const { service, prisma, visibility } = buildService();
      const lead = actor({ id: "e_lead" });
      visibility.canManageTeamWorkOf.mockResolvedValue(true);
      prisma.workUpdate.findUnique.mockResolvedValue({ ...baseWork, status: "completed" });
      prisma.remark.create.mockResolvedValue({ id: "r1", type: "remark" });
      prisma.workUpdate.update.mockResolvedValue({ ...baseWork });

      await service.addRemark("w1", mock<AddRemarkDto>({ type: "remark", body: "Nice work" }), lead);

      expect(prisma.workUpdate.update.mock.calls[0][0].data).toEqual({});
    });

    it("rejects a remark from someone who isn't this team's head/lead or a SUPER_ADMIN", async () => {
      const { service, prisma, visibility } = buildService();
      const stranger = actor({ id: "e_stranger" });
      visibility.canManageTeamWorkOf.mockResolvedValue(false);
      prisma.workUpdate.findUnique.mockResolvedValue({ ...baseWork });

      await expect(service.addRemark("w1", mock<AddRemarkDto>({ type: "remark", body: "x" }), stranger)).rejects.toThrow(ForbiddenException);
    });

    it("notifies the work's owner, not the remark author", async () => {
      const { service, prisma, visibility, notifications } = buildService();
      const lead = actor({ id: "e_lead" });
      visibility.canManageTeamWorkOf.mockResolvedValue(true);
      prisma.workUpdate.findUnique.mockResolvedValue({ ...baseWork, employeeId: "e_owner" });
      prisma.remark.create.mockResolvedValue({ id: "r1", type: "rework" });
      prisma.workUpdate.update.mockResolvedValue({ ...baseWork });

      await service.addRemark("w1", mock<AddRemarkDto>({ type: "rework", body: "Fix this" }), lead);

      expect(notifications.notify).toHaveBeenCalledWith(expect.objectContaining({ recipientId: "e_owner", type: "rework_requested" }));
    });
  });

  describe("resolveRemark", () => {
    it("lets the work's own employee resolve a remark on their own work", async () => {
      const { service, prisma } = buildService();
      const owner = actor({ id: "e_owner" });
      prisma.workUpdate.findUnique.mockResolvedValue({ ...baseWork, employeeId: "e_owner" });
      prisma.remark.findUnique.mockResolvedValue({ id: "r1", workUpdateId: "w1" });
      prisma.remark.update.mockResolvedValue({ id: "r1", resolved: true });

      await expect(service.resolveRemark("w1", "r1", owner)).resolves.toMatchObject({ resolved: true });
    });

    it("rejects a stranger (neither owner nor manager) from resolving it", async () => {
      const { service, prisma, visibility } = buildService();
      const stranger = actor({ id: "e_stranger" });
      visibility.canManageTeamWorkOf.mockResolvedValue(false);
      prisma.workUpdate.findUnique.mockResolvedValue({ ...baseWork, employeeId: "e_owner" });

      await expect(service.resolveRemark("w1", "r1", stranger)).rejects.toThrow(ForbiddenException);
    });

    it("404s when the remark doesn't belong to this work update", async () => {
      const { service, prisma } = buildService();
      const owner = actor({ id: "e_owner" });
      prisma.workUpdate.findUnique.mockResolvedValue({ ...baseWork, employeeId: "e_owner" });
      prisma.remark.findUnique.mockResolvedValue({ id: "r1", workUpdateId: "some-other-work" });

      await expect(service.resolveRemark("w1", "r1", owner)).rejects.toThrow(NotFoundException);
    });
  });

  describe("verifyWork", () => {
    it("rejects a caller without canReviewWork (and not SUPER_ADMIN), even if they can manage the team", async () => {
      const { service, prisma, visibility } = buildService();
      const lead = actor({ id: "e_lead" }); // canReviewWork: false by default
      visibility.canManageTeamWorkOf.mockResolvedValue(true);
      prisma.workUpdate.findUnique.mockResolvedValue({ ...baseWork });

      await expect(service.verifyWork("w1", lead)).rejects.toThrow(ForbiddenException);
    });

    it("marks the work verified and notifies its owner on success", async () => {
      const { service, prisma, visibility, notifications } = buildService();
      const reviewer = actor({
        id: "e_reviewer",
        permissions: {
          canViewOtherEmployees: true,
          canEditOwnWork: true,
          canDeleteOwnWork: false,
          canUploadAttachments: true,
          canComment: true,
          canManageEmployees: false,
          canReviewWork: true,
          canManageAllTasks: false,
          canExportReports: false,
        },
      });
      visibility.canManageTeamWorkOf.mockResolvedValue(true);
      prisma.workUpdate.findUnique.mockResolvedValue({ ...baseWork, employeeId: "e_owner" });
      prisma.workUpdate.update.mockResolvedValue({ ...baseWork, verificationStatus: "verified" });

      await service.verifyWork("w1", reviewer);

      const dataArg = prisma.workUpdate.update.mock.calls[0][0].data;
      expect(dataArg.verificationStatus).toBe("verified");
      expect(dataArg.queueStatus).toBe("done");
      expect(notifications.notify).toHaveBeenCalledWith(expect.objectContaining({ recipientId: "e_owner", type: "work_verified" }));
    });
  });

  describe("setReviewStatus", () => {
    it("rejects a caller who can't manage this employee's team work", async () => {
      const { service, prisma, visibility } = buildService();
      const stranger = actor({ id: "e_stranger" });
      visibility.canManageTeamWorkOf.mockResolvedValue(false);
      prisma.workUpdate.findUnique.mockResolvedValue({ ...baseWork });

      await expect(service.setReviewStatus("w1", "approved", stranger)).rejects.toThrow(ForbiddenException);
    });
  });

  describe("addComment", () => {
    it("does not notify the author when they comment on their own work", async () => {
      const { service, prisma, notifications } = buildService();
      const owner = actor({ id: "e_owner" });
      prisma.workUpdate.findUnique.mockResolvedValue({ ...baseWork, employeeId: "e_owner" });
      prisma.workComment.create.mockResolvedValue({ id: "c1" });

      await service.addComment("w1", mock<AddCommentDto>({ body: "note to self" }), owner);

      expect(notifications.notify).not.toHaveBeenCalled();
    });

    it("rejects a commenter without canComment", async () => {
      const { service, prisma } = buildService();
      const noComment = actor({
        id: "e_owner",
        permissions: {
          canViewOtherEmployees: false,
          canEditOwnWork: true,
          canDeleteOwnWork: false,
          canUploadAttachments: true,
          canComment: false,
          canManageEmployees: false,
          canReviewWork: false,
          canManageAllTasks: false,
          canExportReports: false,
        },
      });
      prisma.workUpdate.findUnique.mockResolvedValue({ ...baseWork, employeeId: "e_owner" });

      await expect(service.addComment("w1", mock<AddCommentDto>({ body: "x" }), noComment)).rejects.toThrow(ForbiddenException);
    });
  });
});
