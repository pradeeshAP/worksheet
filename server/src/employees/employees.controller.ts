import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post } from "@nestjs/common";
import { EmployeesService } from "./employees.service";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { ZodValidationPipe } from "../common/pipes/zod-validation.pipe";
import { createEmployeeSchema, type CreateEmployeeDto } from "./dto/create-employee.dto";
import { updateEmployeeSchema, type UpdateEmployeeDto } from "./dto/update-employee.dto";
import type { AuthenticatedUser } from "../auth/auth.types";

@Controller("employees")
export class EmployeesController {
  constructor(private readonly employees: EmployeesService) {}

  @Get()
  findAll(@CurrentUser() user: AuthenticatedUser) {
    return this.employees.findAllVisibleTo(user);
  }

  @Get(":id")
  findOne(@Param("id") id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.employees.findOneVisibleTo(id, user);
  }

  @Post()
  create(@Body(new ZodValidationPipe(createEmployeeSchema)) body: CreateEmployeeDto, @CurrentUser() user: AuthenticatedUser) {
    return this.employees.create(body, user);
  }

  @Patch(":id")
  update(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(updateEmployeeSchema)) body: UpdateEmployeeDto,
    @CurrentUser() user: AuthenticatedUser
  ) {
    return this.employees.update(id, body, user);
  }

  @Delete(":id")
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@Param("id") id: string, @CurrentUser() user: AuthenticatedUser) {
    await this.employees.remove(id, user);
  }

  @Post(":id/resend-invite")
  @HttpCode(HttpStatus.OK)
  async resendInvite(@Param("id") id: string, @CurrentUser() user: AuthenticatedUser) {
    await this.employees.resendInvite(id, user);
    return { ok: true };
  }
}
