import { Controller, Get } from "@nestjs/common";
import { ActivitiesService } from "./activities.service";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import type { AuthenticatedUser } from "../auth/auth.types";

@Controller("activities")
export class ActivitiesController {
  constructor(private readonly activities: ActivitiesService) {}

  @Get()
  findAll(@CurrentUser() user: AuthenticatedUser) {
    return this.activities.findAllVisibleTo(user);
  }
}
