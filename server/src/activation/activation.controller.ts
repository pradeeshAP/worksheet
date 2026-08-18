import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post } from "@nestjs/common";
import { ActivationService } from "./activation.service";
import { Public } from "../common/decorators/public.decorator";
import { ZodValidationPipe } from "../common/pipes/zod-validation.pipe";
import { completeActivationSchema, type CompleteActivationDto } from "./dto/complete-activation.dto";

@Controller("activation")
export class ActivationController {
  constructor(private readonly activation: ActivationService) {}

  @Public()
  @Get(":token")
  preview(@Param("token") token: string) {
    return this.activation.preview(token);
  }

  @Public()
  @Post(":token/complete")
  @HttpCode(HttpStatus.OK)
  async complete(@Param("token") token: string, @Body(new ZodValidationPipe(completeActivationSchema)) body: CompleteActivationDto) {
    await this.activation.complete(token, body.password, body.confirmPassword);
    return { ok: true };
  }
}
