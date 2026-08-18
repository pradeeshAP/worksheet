import { ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { randomUUID } from "crypto";
import { PrismaService } from "../prisma/prisma.service";
import { VisibilityContextService } from "../common/visibility-context.service";
import { StorageService } from "../storage/storage.service";
import { can } from "../common/permissions";
import type { AuthenticatedUser } from "../auth/auth.types";

@Injectable()
export class AttachmentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly visibility: VisibilityContextService,
    private readonly storage: StorageService
  ) {}

  /** Same visibility rule as the parent work update — an attachment is never more visible than the work it belongs to. */
  private async assertWorkVisible(workId: string, actor: AuthenticatedUser) {
    const work = await this.prisma.workUpdate.findUnique({ where: { id: workId } });
    if (!work) throw new NotFoundException("Work update not found.");
    if (work.employeeId !== actor.id) {
      const viewableIds = await this.visibility.viewableIdsFor(actor);
      if (!viewableIds.has(work.employeeId)) throw new NotFoundException("Work update not found.");
    }
    return work;
  }

  async upload(workId: string, file: Express.Multer.File, actor: AuthenticatedUser) {
    await this.assertWorkVisible(workId, actor);
    if (!can(actor, "canUploadAttachments") && actor.role !== "SUPER_ADMIN") {
      throw new ForbiddenException("Missing required permission: canUploadAttachments");
    }

    // Server-generated key, never derived from the uploaded filename — no
    // path-traversal surface from user-controlled input.
    const storagePath = randomUUID();
    await this.storage.save(storagePath, file.buffer);

    return this.prisma.attachment.create({
      data: {
        workUpdateId: workId,
        name: file.originalname,
        size: file.size,
        type: file.mimetype,
        storagePath,
      },
    });
  }

  async download(workId: string, attachmentId: string, actor: AuthenticatedUser) {
    await this.assertWorkVisible(workId, actor);
    const attachment = await this.prisma.attachment.findUnique({ where: { id: attachmentId } });
    if (!attachment || attachment.workUpdateId !== workId || !attachment.storagePath) {
      throw new NotFoundException("Attachment not found.");
    }
    const buffer = await this.storage.read(attachment.storagePath);
    return { attachment, buffer };
  }

  async remove(workId: string, attachmentId: string, actor: AuthenticatedUser) {
    await this.assertWorkVisible(workId, actor);
    const attachment = await this.prisma.attachment.findUnique({ where: { id: attachmentId } });
    if (!attachment || attachment.workUpdateId !== workId) throw new NotFoundException("Attachment not found.");

    await this.prisma.attachment.delete({ where: { id: attachmentId } });
    if (attachment.storagePath) await this.storage.remove(attachment.storagePath);
  }
}
