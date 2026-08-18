import { Injectable, Logger } from "@nestjs/common";

export interface ActivationEmailInput {
  to: string;
  name: string;
  activationUrl: string;
  expiresAt: Date;
}

export interface PasswordResetEmailInput {
  to: string;
  name: string;
  resetUrl: string;
  expiresAt: Date;
}

/**
 * Swappable interface — swap the provider bound to this token in
 * mail.module.ts (MAIL_PROVIDER=console|resend) without touching any
 * caller. ConsoleMailService below is the dev-mode implementation: it never
 * sends anything, just logs the activation link so local development and
 * e2e tests don't need a real mail provider.
 */
export abstract class MailService {
  abstract sendActivationEmail(input: ActivationEmailInput): Promise<void>;
  abstract sendPasswordResetEmail(input: PasswordResetEmailInput): Promise<void>;
}

@Injectable()
export class ConsoleMailService extends MailService {
  private readonly logger = new Logger("Mail(dev)");

  async sendActivationEmail(input: ActivationEmailInput): Promise<void> {
    this.logger.log(
      `Activation email for ${input.name} <${input.to}> (expires ${input.expiresAt.toISOString()}):\n  ${input.activationUrl}`
    );
  }

  async sendPasswordResetEmail(input: PasswordResetEmailInput): Promise<void> {
    this.logger.log(
      `Password reset email for ${input.name} <${input.to}> (expires ${input.expiresAt.toISOString()}):\n  ${input.resetUrl}`
    );
  }
}
