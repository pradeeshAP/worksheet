import { Module } from "@nestjs/common";
import { WorkUpdatesController } from "./work-updates.controller";
import { WorkUpdatesService } from "./work-updates.service";
import { AttachmentsService } from "./attachments.service";
import { NotificationsModule } from "../notifications/notifications.module";
import { ActivitiesModule } from "../activities/activities.module";

@Module({
  imports: [NotificationsModule, ActivitiesModule],
  controllers: [WorkUpdatesController],
  providers: [WorkUpdatesService, AttachmentsService],
})
export class WorkUpdatesModule {}
