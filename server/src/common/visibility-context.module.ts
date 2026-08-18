import { Global, Module } from "@nestjs/common";
import { VisibilityContextService } from "./visibility-context.service";

@Global()
@Module({
  providers: [VisibilityContextService],
  exports: [VisibilityContextService],
})
export class VisibilityContextModule {}
