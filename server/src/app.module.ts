import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { ThrottlerGuard, ThrottlerModule } from "@nestjs/throttler";
import { ScheduleModule } from "@nestjs/schedule";
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from "@nestjs/core";
import { LoggerModule } from "nestjs-pino";
import { configuration } from "./config/configuration";
import { PrismaModule } from "./prisma/prisma.module";
import { VisibilityContextModule } from "./common/visibility-context.module";
import { StorageModule } from "./storage/storage.module";
import { MailModule } from "./mail/mail.module";
import { AuthModule } from "./auth/auth.module";
import { ActivationModule } from "./activation/activation.module";
import { EmployeesModule } from "./employees/employees.module";
import { TeamsModule } from "./teams/teams.module";
import { WorkUpdatesModule } from "./work-updates/work-updates.module";
import { CalendarModule } from "./calendar/calendar.module";
import { NotificationsModule } from "./notifications/notifications.module";
import { ActivitiesModule } from "./activities/activities.module";
import { JobsModule } from "./jobs/jobs.module";
import { HealthModule } from "./health/health.module";
import { CompanyModule } from "./company/company.module";
import { TasksModule } from "./tasks/tasks.module";
import { JwtAuthGuard } from "./common/guards/jwt-auth.guard";
import { GlobalExceptionFilter } from "./common/filters/global-exception.filter";
import { SanitizeResponseInterceptor } from "./common/interceptors/sanitize-response.interceptor";

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, load: [configuration] }),
    LoggerModule.forRoot({ pinoHttp: { autoLogging: true, redact: ["req.headers.cookie", "req.headers.authorization"] } }),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 100 }]),
    ScheduleModule.forRoot(),
    PrismaModule,
    VisibilityContextModule,
    StorageModule,
    MailModule,
    AuthModule,
    ActivationModule,
    EmployeesModule,
    TeamsModule,
    WorkUpdatesModule,
    CalendarModule,
    NotificationsModule,
    ActivitiesModule,
    JobsModule,
    HealthModule,
    CompanyModule,
    TasksModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_FILTER, useClass: GlobalExceptionFilter },
    { provide: APP_INTERCEPTOR, useClass: SanitizeResponseInterceptor },
  ],
})
export class AppModule {}
