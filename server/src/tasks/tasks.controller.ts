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
  Res,
  UploadedFile,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { memoryStorage } from "multer";
import type { Response } from "express";
import { TasksService } from "./tasks.service";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { buildTemplate } from "../common/xlsx.util";
import { ZodValidationPipe } from "../common/pipes/zod-validation.pipe";
import {
  addTaskCommentSchema,
  type AddTaskCommentDto,
  createTaskSchema,
  type CreateTaskDto,
  setTaskReviewStatusSchema,
  type SetTaskReviewStatusDto,
  updateTaskSchema,
  type UpdateTaskDto,
} from "./dto/task.schemas";
import type { AuthenticatedUser } from "../auth/auth.types";

@Controller("tasks")
export class TasksController {
  constructor(private readonly tasks: TasksService) {}

  @Get()
  findAll(@CurrentUser() user: AuthenticatedUser) {
    return this.tasks.findAllVisibleTo(user);
  }

  // Static routes must be declared before the `:id` param route so they aren't captured by it.
  @Get("import-template")
  importTemplate(@Res() res: Response) {
    const buffer = buildTemplate(
      ["Assignee", "Project", "Section", "Module", "Feature", "Feature Name", "Start Date", "Due Date", "End Date", "Status", "Queue Status", "Priority", "Remarks", "Blockers"],
      {
        Assignee: "employee@ascendingsoftware.in",
        Project: "YDOT",
        Section: "Frontend",
        Module: "Auth",
        Feature: "LOGIN-01",
        "Feature Name": "Build the login screen",
        "Start Date": "2026-08-18",
        "Due Date": "2026-08-25",
        "End Date": "",
        Status: "not_started",
        "Queue Status": "todo",
        Priority: "medium",
        Remarks: "",
        Blockers: "",
      }
    );
    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    res.setHeader("Content-Disposition", 'attachment; filename="task-import-template.xlsx"');
    res.send(buffer);
  }

  @Post("bulk-import")
  @UseInterceptors(FileInterceptor("file", { storage: memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } }))
  bulkImport(@UploadedFile() file: Express.Multer.File, @CurrentUser() user: AuthenticatedUser) {
    if (!file) throw new BadRequestException("No file uploaded.");
    return this.tasks.bulkImport(file.buffer, user);
  }

  @Get(":id")
  findOne(@Param("id") id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.tasks.findOneVisibleTo(id, user);
  }

  @Post()
  create(@Body(new ZodValidationPipe(createTaskSchema)) body: CreateTaskDto, @CurrentUser() user: AuthenticatedUser) {
    return this.tasks.create(body, user);
  }

  @Patch(":id")
  update(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(updateTaskSchema)) body: UpdateTaskDto,
    @CurrentUser() user: AuthenticatedUser
  ) {
    return this.tasks.update(id, body, user);
  }

  @Delete(":id")
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@Param("id") id: string, @CurrentUser() user: AuthenticatedUser) {
    await this.tasks.remove(id, user);
  }

  @Post(":id/verify")
  verify(@Param("id") id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.tasks.verify(id, user);
  }

  @Post(":id/review")
  review(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(setTaskReviewStatusSchema)) body: SetTaskReviewStatusDto,
    @CurrentUser() user: AuthenticatedUser
  ) {
    return this.tasks.setReviewStatus(id, body.status, user);
  }

  @Post(":id/comments")
  addComment(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(addTaskCommentSchema)) body: AddTaskCommentDto,
    @CurrentUser() user: AuthenticatedUser
  ) {
    return this.tasks.addComment(id, body, user);
  }
}

