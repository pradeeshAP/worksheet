import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  Res,
  UploadedFile,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { memoryStorage } from "multer";
import type { Response } from "express";
import { WorkUpdatesService } from "./work-updates.service";
import { AttachmentsService } from "./attachments.service";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { buildTemplate } from "../common/xlsx.util";
import { ZodValidationPipe } from "../common/pipes/zod-validation.pipe";
import {
  addCommentSchema,
  type AddCommentDto,
  addRemarkSchema,
  type AddRemarkDto,
  createWorkUpdateSchema,
  type CreateWorkUpdateDto,
  setReviewStatusSchema,
  type SetReviewStatusDto,
  updateWorkUpdateSchema,
  type UpdateWorkUpdateDto,
} from "./dto/work-update.schemas";
import type { AuthenticatedUser } from "../auth/auth.types";

const MAX_ATTACHMENT_BYTES = 20 * 1024 * 1024;

@Controller("work-updates")
export class WorkUpdatesController {
  constructor(
    private readonly workUpdates: WorkUpdatesService,
    private readonly attachments: AttachmentsService
  ) {}

  @Get()
  findAll(@CurrentUser() user: AuthenticatedUser, @Query("employeeId") employeeId?: string) {
    return this.workUpdates.findAllVisibleTo(user, employeeId);
  }

  // Static routes before the `:id` param route so they aren't captured by it.
  @Get("import-template")
  importTemplate(@Res() res: Response) {
    const buffer = buildTemplate(
      ["Employee", "Date", "Project", "Module", "Section", "Feature", "Task", "Description", "Start Date", "Due Date", "End Date", "Status", "Queue Status", "Issues", "Blockers", "Solutions", "Achievements", "Tomorrow Plan"],
      {
        Employee: "employee@ascendingsoftware.in",
        Date: "2026-08-18",
        Project: "YDOT",
        Module: "Auth",
        Section: "Frontend",
        Feature: "LOGIN-01",
        Task: "Wire the login form to the API",
        Description: "Hooked up validation and error states.",
        "Start Date": "2026-08-18",
        "Due Date": "2026-08-19",
        "End Date": "",
        Status: "in_progress",
        "Queue Status": "in_progress",
        Issues: "",
        Blockers: "",
        Solutions: "",
        Achievements: "",
        "Tomorrow Plan": "Add remember-me.",
      }
    );
    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    res.setHeader("Content-Disposition", 'attachment; filename="work-update-import-template.xlsx"');
    res.send(buffer);
  }

  @Post("bulk-import")
  @UseInterceptors(FileInterceptor("file", { storage: memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } }))
  bulkImport(@UploadedFile() file: Express.Multer.File, @CurrentUser() user: AuthenticatedUser) {
    if (!file) throw new BadRequestException("No file uploaded.");
    return this.workUpdates.bulkImport(file.buffer, user);
  }

  @Get(":id")
  findOne(@Param("id") id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.workUpdates.findOneVisibleTo(id, user);
  }

  @Post()
  create(@Body(new ZodValidationPipe(createWorkUpdateSchema)) body: CreateWorkUpdateDto, @CurrentUser() user: AuthenticatedUser) {
    return this.workUpdates.create(body, user);
  }

  @Patch(":id")
  update(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(updateWorkUpdateSchema)) body: UpdateWorkUpdateDto,
    @CurrentUser() user: AuthenticatedUser
  ) {
    return this.workUpdates.update(id, body, user);
  }

  @Delete(":id")
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@Param("id") id: string, @CurrentUser() user: AuthenticatedUser) {
    await this.workUpdates.remove(id, user);
  }

  @Post(":id/comments")
  addComment(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(addCommentSchema)) body: AddCommentDto,
    @CurrentUser() user: AuthenticatedUser
  ) {
    return this.workUpdates.addComment(id, body, user);
  }

  @Post(":id/remarks")
  addRemark(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(addRemarkSchema)) body: AddRemarkDto,
    @CurrentUser() user: AuthenticatedUser
  ) {
    return this.workUpdates.addRemark(id, body, user);
  }

  @Patch(":id/remarks/:remarkId")
  resolveRemark(@Param("id") id: string, @Param("remarkId") remarkId: string, @CurrentUser() user: AuthenticatedUser) {
    return this.workUpdates.resolveRemark(id, remarkId, user);
  }

  @Post(":id/verify")
  verify(@Param("id") id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.workUpdates.verifyWork(id, user);
  }

  @Post(":id/review")
  review(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(setReviewStatusSchema)) body: SetReviewStatusDto,
    @CurrentUser() user: AuthenticatedUser
  ) {
    return this.workUpdates.setReviewStatus(id, body.status, user);
  }

  @Post(":id/attachments")
  @UseInterceptors(FileInterceptor("file", { storage: memoryStorage(), limits: { fileSize: MAX_ATTACHMENT_BYTES } }))
  uploadAttachment(@Param("id") id: string, @UploadedFile() file: Express.Multer.File, @CurrentUser() user: AuthenticatedUser) {
    return this.attachments.upload(id, file, user);
  }

  @Get(":id/attachments/:attachmentId")
  async downloadAttachment(
    @Param("id") id: string,
    @Param("attachmentId") attachmentId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Res() res: Response
  ) {
    const { attachment, buffer } = await this.attachments.download(id, attachmentId, user);
    res.setHeader("Content-Type", attachment.type || "application/octet-stream");
    res.setHeader("Content-Disposition", `attachment; filename="${encodeURIComponent(attachment.name)}"`);
    res.send(buffer);
  }

  @Delete(":id/attachments/:attachmentId")
  @HttpCode(HttpStatus.NO_CONTENT)
  async removeAttachment(@Param("id") id: string, @Param("attachmentId") attachmentId: string, @CurrentUser() user: AuthenticatedUser) {
    await this.attachments.remove(id, attachmentId, user);
  }
}
