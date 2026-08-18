import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { randomUUID } from "crypto";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { ActivationService } from "../activation/activation.service";
import { AuthService } from "../auth/auth.service";
import { VisibilityContextService } from "../common/visibility-context.service";
import { ActivitiesService } from "../activities/activities.service";
import { StorageService } from "../storage/storage.service";
import { can } from "../common/permissions";
import type { AuthenticatedUser } from "../auth/auth.types";
import type { CreateEmployeeDto } from "./dto/create-employee.dto";
import type { UpdateEmployeeDto } from "./dto/update-employee.dto";

const PRISMA_UNIQUE_CONSTRAINT = "P2002";

/** URL prefix stored in `employee.avatar`; kept relative so it survives a host/domain change. */
export const AVATAR_URL_PREFIX = "/employees/avatars/";
const AVATAR_MIME_EXT: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
};
export const MAX_AVATAR_BYTES = 5 * 1024 * 1024;

/**
 * Fields an employee may change on their own record without
 * canManageEmployees — personal-profile info (matches what
 * src/features/settings/settings-view.tsx actually lets a user edit about
 * themselves) plus contact/bio fields. Everything else (role, permissions,
 * status, workVisibility, employeeId, reportingManagerId, teamId/teamRole,
 * department, designation, email) is admin-only, since any of those in
 * self-service would be a privilege-escalation or identity bug, not a
 * profile edit.
 */
const SELF_EDITABLE_FIELDS = new Set<keyof UpdateEmployeeDto>([
  "name",
  "phone",
  "location",
  "avatar",
  "bio",
  "skills",
  "dateOfBirth",
  "gender",
  "bloodGroup",
  "maritalStatus",
  "address",
  "emergencyContact",
  "workMode",
  "shift",
  "github",
  "linkedin",
  "website",
  "notificationPreferences",
]);

@Injectable()
export class EmployeesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activation: ActivationService,
    private readonly auth: AuthService,
    private readonly visibility: VisibilityContextService,
    private readonly activities: ActivitiesService,
    private readonly storage: StorageService
  ) {}

  async findAllVisibleTo(actor: AuthenticatedUser) {
    const viewableIds = await this.visibility.viewableIdsFor(actor);
    return this.prisma.employee.findMany({
      where: { id: { in: [...viewableIds] } },
      orderBy: { createdAt: "asc" },
    });
  }

  async findOneVisibleTo(id: string, actor: AuthenticatedUser) {
    if (id !== actor.id) {
      const viewableIds = await this.visibility.viewableIdsFor(actor);
      if (!viewableIds.has(id)) throw new NotFoundException("Employee not found.");
    }
    const employee = await this.prisma.employee.findUnique({ where: { id } });
    if (!employee) throw new NotFoundException("Employee not found.");
    return employee;
  }

  async create(dto: CreateEmployeeDto, actor: AuthenticatedUser) {
    const status = dto.sendInvite ? "invited" : (dto.status ?? "active");

    let employee;
    try {
      employee = await this.prisma.employee.create({
        data: {
          employeeId: dto.employeeId,
          name: dto.name,
          email: dto.email.toLowerCase(),
          phone: dto.phone,
          avatar: dto.avatar,
          department: dto.department,
          designation: dto.designation,
          role: dto.role,
          joiningDate: new Date(dto.joiningDate),
          reportingManagerId: dto.reportingManagerId ?? null,
          status,
          location: dto.location,
          permissions: dto.permissions,
          workVisibility: dto.workVisibility,
          teamId: dto.teamId,
          teamRole: dto.teamRole,
          bio: dto.bio,
          skills: dto.skills ?? [],
          dateOfBirth: dto.dateOfBirth ? new Date(dto.dateOfBirth) : undefined,
          gender: dto.gender,
          bloodGroup: dto.bloodGroup,
          maritalStatus: dto.maritalStatus,
          address: dto.address,
          emergencyContact: dto.emergencyContact === null ? Prisma.JsonNull : dto.emergencyContact,
          workMode: dto.workMode,
          employmentType: dto.employmentType,
          shift: dto.shift,
          experienceYears: dto.experienceYears,
          github: dto.github,
          linkedin: dto.linkedin,
          website: dto.website,
          notificationPreferences: dto.notificationPreferences === null ? Prisma.JsonNull : dto.notificationPreferences,
          invitedAt: dto.sendInvite ? new Date() : undefined,
        },
      });
    } catch (err) {
      // A concurrent request can slip past any pre-check race; the unique
      // index is the real guarantee, so translate its violation into a clean
      // 409 rather than letting a raw Prisma error become an opaque 500.
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === PRISMA_UNIQUE_CONSTRAINT) {
        const target = (err.meta?.target as string[] | undefined) ?? [];
        if (target.includes("email")) throw new ConflictException("An employee with that email already exists.");
        if (target.includes("employeeId")) throw new ConflictException("That employee ID is already in use.");
        throw new ConflictException("That employee already exists.");
      }
      throw err;
    }

    if (dto.sendInvite) {
      await this.activation.createInvite(employee.id, actor.id);
    }

    await this.activities.log(actor.id, "added a new employee", employee.name, "employee");

    return employee;
  }

  async update(id: string, dto: UpdateEmployeeDto, actor: AuthenticatedUser) {
    const before = await this.findOneVisibleTo(id, actor); // 404s if it doesn't exist / isn't visible

    const isPrivileged = actor.role === "SUPER_ADMIN" || can(actor, "canManageEmployees");
    if (!isPrivileged) {
      if (id !== actor.id) throw new ForbiddenException("You can only edit your own profile.");
      const disallowed = Object.keys(dto).filter((key) => !SELF_EDITABLE_FIELDS.has(key as keyof UpdateEmployeeDto));
      if (disallowed.length > 0) {
        throw new ForbiddenException(`You don't have permission to change: ${disallowed.join(", ")}`);
      }
    }

    const employee = await this.prisma.employee.update({
      where: { id },
      // Built explicitly (not `...dto`) for two reasons: Prisma's generated
      // update-input type is a checked/unchecked union keyed off which
      // relation-backed scalars (reportingManagerId, teamId) are present,
      // which a generic object spread can't reliably satisfy; and the
      // `emergencyContact` Json column needs the `Prisma.JsonNull` sentinel
      // for an explicit clear — a plain `null` is ambiguous to Prisma's
      // Json input type and fails to compile.
      data: {
        employeeId: dto.employeeId,
        name: dto.name,
        email: dto.email?.toLowerCase(),
        phone: dto.phone,
        avatar: dto.avatar,
        department: dto.department,
        designation: dto.designation,
        role: dto.role,
        joiningDate: dto.joiningDate ? new Date(dto.joiningDate) : undefined,
        reportingManagerId: dto.reportingManagerId,
        status: dto.status,
        location: dto.location,
        permissions: dto.permissions,
        workVisibility: dto.workVisibility,
        teamId: dto.teamId,
        teamRole: dto.teamRole,
        bio: dto.bio,
        skills: dto.skills,
        dateOfBirth: dto.dateOfBirth ? new Date(dto.dateOfBirth) : dto.dateOfBirth === null ? null : undefined,
        gender: dto.gender,
        bloodGroup: dto.bloodGroup,
        maritalStatus: dto.maritalStatus,
        address: dto.address,
        emergencyContact: dto.emergencyContact === null ? Prisma.JsonNull : dto.emergencyContact,
        workMode: dto.workMode,
        employmentType: dto.employmentType,
        shift: dto.shift,
        experienceYears: dto.experienceYears,
        github: dto.github,
        linkedin: dto.linkedin,
        website: dto.website,
        notificationPreferences: dto.notificationPreferences === null ? Prisma.JsonNull : dto.notificationPreferences,
      },
    });

    // Server-enforced: disabling (or otherwise moving off "active") an
    // employee immediately kills every session they're holding, rather than
    // waiting for their access token to expire on its own.
    if (before.status === "active" && employee.status !== "active") {
      await this.auth.revokeAllSessions(employee.id);
    }

    return employee;
  }

  async remove(id: string, actor: AuthenticatedUser) {
    if (id === actor.id) throw new ForbiddenException("You cannot delete your own account.");
    await this.findOneVisibleTo(id, actor);
    await this.auth.revokeAllSessions(id);
    await this.prisma.employee.delete({ where: { id } });
  }

  async resendInvite(id: string, actor: AuthenticatedUser) {
    await this.findOneVisibleTo(id, actor); // 404s if it doesn't exist / isn't visible
    await this.activation.resendInvite(id, actor.id); // 400s if not still 'invited'
  }

  /** A person may set their own photo; an admin (canManageEmployees) may set anyone's. */
  async setAvatar(id: string, file: Express.Multer.File, actor: AuthenticatedUser) {
    if (id !== actor.id && !can(actor, "canManageEmployees") && actor.role !== "SUPER_ADMIN") {
      throw new ForbiddenException("You can only change your own photo.");
    }
    const existing = await this.prisma.employee.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException("Employee not found.");

    const ext = AVATAR_MIME_EXT[file.mimetype];
    if (!ext) throw new BadRequestException("Photo must be a PNG, JPEG, WebP or GIF image.");

    // Server-generated key, never derived from the uploaded filename.
    const key = `avatar_${randomUUID()}.${ext}`;
    await this.storage.save(key, file.buffer);

    // Best-effort cleanup of the previous file so disk doesn't leak on re-upload.
    const prevKey = existing.avatar?.startsWith(AVATAR_URL_PREFIX)
      ? existing.avatar.slice(AVATAR_URL_PREFIX.length)
      : null;

    const employee = await this.prisma.employee.update({
      where: { id },
      data: { avatar: `${AVATAR_URL_PREFIX}${key}` },
    });
    if (prevKey && prevKey !== key) await this.storage.remove(prevKey);
    return employee;
  }

  /** Public read — avatar keys are unguessable UUIDs and photos are low-sensitivity. */
  async readAvatar(key: string) {
    const ext = key.split(".").pop() ?? "";
    const mimetype = Object.entries(AVATAR_MIME_EXT).find(([, e]) => e === ext)?.[0] ?? "application/octet-stream";
    const buffer = await this.storage.read(key).catch(() => {
      throw new NotFoundException("Avatar not found.");
    });
    return { buffer, mimetype };
  }
}
