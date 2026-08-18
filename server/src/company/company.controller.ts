import { Body, Controller, ForbiddenException, Get, Patch } from "@nestjs/common";
import { CompanyService } from "./company.service";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { ZodValidationPipe } from "../common/pipes/zod-validation.pipe";
import { updateCompanySchema, type UpdateCompanyDto } from "./dto/update-company.dto";
import type { AuthenticatedUser } from "../auth/auth.types";

@Controller("company")
export class CompanyController {
  constructor(private readonly company: CompanyService) {}

  @Get()
  get() {
    return this.company.get();
  }

  @Patch()
  update(@Body(new ZodValidationPipe(updateCompanySchema)) body: UpdateCompanyDto, @CurrentUser() user: AuthenticatedUser) {
    if (user.role !== "SUPER_ADMIN") {
      throw new ForbiddenException("Only Super Admins can edit company settings.");
    }
    return this.company.update(body);
  }
}
