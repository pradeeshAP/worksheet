import { Controller, Get, Param } from "@nestjs/common";
import { TeamsService } from "./teams.service";

@Controller("teams")
export class TeamsController {
  constructor(private readonly teams: TeamsService) {}

  @Get()
  findAll() {
    return this.teams.findAll();
  }

  @Get(":id")
  findOne(@Param("id") id: string) {
    return this.teams.findOne(id);
  }
}
