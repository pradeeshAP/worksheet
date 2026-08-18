import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post } from "@nestjs/common";
import { CalendarService } from "./calendar.service";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { ZodValidationPipe } from "../common/pipes/zod-validation.pipe";
import { createEventSchema, type CreateEventDto, updateEventSchema, type UpdateEventDto } from "./dto/calendar-event.schemas";
import type { AuthenticatedUser } from "../auth/auth.types";

@Controller("events")
export class CalendarController {
  constructor(private readonly calendar: CalendarService) {}

  @Get()
  findAll(@CurrentUser() user: AuthenticatedUser) {
    return this.calendar.findAllVisibleTo(user);
  }

  @Get(":id")
  findOne(@Param("id") id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.calendar.findOneVisibleTo(id, user);
  }

  @Post()
  create(@Body(new ZodValidationPipe(createEventSchema)) body: CreateEventDto, @CurrentUser() user: AuthenticatedUser) {
    return this.calendar.create(body, user);
  }

  @Patch(":id")
  update(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(updateEventSchema)) body: UpdateEventDto,
    @CurrentUser() user: AuthenticatedUser
  ) {
    return this.calendar.update(id, body, user);
  }

  @Delete(":id")
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@Param("id") id: string, @CurrentUser() user: AuthenticatedUser) {
    await this.calendar.remove(id, user);
  }
}
