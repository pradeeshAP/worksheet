import { Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { ConsoleMailService, MailService } from "./mail.service";
import { ResendMailService } from "./resend-mail.service";
import type { Env } from "../config/env.schema";

@Module({
  imports: [ConfigModule],
  providers: [
    {
      provide: MailService,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => {
        const provider = config.get("MAIL_PROVIDER", { infer: true });
        switch (provider) {
          case "resend":
            return new ResendMailService(config);
          case "console":
            return new ConsoleMailService();
          default:
            // Exhaustiveness guard: env.schema.ts's MAIL_PROVIDER enum is the
            // only place a new provider gets added — this throws at boot,
            // not silently falling back, if the two ever drift apart.
            throw new Error(`Unknown MAIL_PROVIDER: ${provider satisfies never}`);
        }
      },
    },
  ],
  exports: [MailService],
})
export class MailModule {}
