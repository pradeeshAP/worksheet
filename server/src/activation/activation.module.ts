import { Module } from "@nestjs/common";
import { ActivationController } from "./activation.controller";
import { ActivationService } from "./activation.service";
import { MailModule } from "../mail/mail.module";

@Module({
  imports: [MailModule],
  controllers: [ActivationController],
  providers: [ActivationService],
  exports: [ActivationService],
})
export class ActivationModule {}
