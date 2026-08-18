import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post } from "@nestjs/common";
import { TasksService } from "./tasks.service";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { ZodValidationPipe } from "../common/pipes/zod-validation.pipe";
import {
  addTaskCommentSchema,
  type AddTaskCommentDto,
  createTaskSchema,
  type CreateTaskDto,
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

  @Post(":id/comments")
  addComment(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(addTaskCommentSchema)) body: AddTaskCommentDto,
    @CurrentUser() user: AuthenticatedUser
  ) {
    return this.tasks.addComment(id, body, user);
  }
}
