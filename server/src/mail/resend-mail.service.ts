import { Logger } from "@nestjs/common";
import type { ConfigService } from "@nestjs/config";
import { Resend } from "resend";
import { MailService, type ActivationEmailInput, type PasswordResetEmailInput } from "./mail.service";
import type { Env } from "../config/env.schema";

/** Real email delivery via Resend — bound in mail.module.ts when MAIL_PROVIDER=resend. */
export class ResendMailService extends MailService {
  private readonly resend: Resend;
  private readonly from: string;
  private readonly logger: Logger;

  constructor(config: ConfigService<Env, true>) {
    super();
    this.resend = new Resend(config.get("RESEND_API_KEY", { infer: true }));
    this.from = config.get("MAIL_FROM", { infer: true });
    this.logger = new Logger("Mail(resend)");
  }

  async sendActivationEmail(input: ActivationEmailInput): Promise<void> {
    const html = `
      <div style="font-family: sans-serif; max-width: 480px; margin: 0 auto;">
        <p>Hi ${input.name},</p>
        <p>You've been invited to join ASCENDING SOFTWARES. Set up your account to get started:</p>
        <a href="${input.activationUrl}" style="background:#6d5cff;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:600;">
          Activate your account
        </a>
        <p style="color:#888; font-size: 13px;">This link expires ${input.expiresAt.toUTCString()}.</p>
      </div>
    `;

    try {
      await this.resend.emails.send({
        from: this.from,
        to: input.to,
        subject: "You're invited to ASCENDING SOFTWARES",
        html,
      });
    } catch (error) {
      this.logger.error(`Resend failed to send activation email to ${input.to}: ${(error as Error).message}`);
      throw error;
    }
    this.logger.log(`Activation email sent via Resend to ${input.to}`);
  }

  async sendPasswordResetEmail(input: PasswordResetEmailInput): Promise<void> {
    const html = `
      <div style="font-family: sans-serif; max-width: 480px; margin: 0 auto;">
        <p>Hi ${input.name},</p>
        <p>We received a request to reset your ASCENDING SOFTWARES password. Choose a new one:</p>
        <a href="${input.resetUrl}" style="background:#6d5cff;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:600;">
          Reset your password
        </a>
        <p style="color:#888; font-size: 13px;">This link expires ${input.expiresAt.toUTCString()}. If you didn't request this, you can safely ignore this email.</p>
      </div>
    `;

    try {
      await this.resend.emails.send({
        from: this.from,
        to: input.to,
        subject: "Reset your ASCENDING SOFTWARES password",
        html,
      });
    } catch (error) {
      this.logger.error(`Resend failed to send password reset email to ${input.to}: ${(error as Error).message}`);
      throw error;
    }
    this.logger.log(`Password reset email sent via Resend to ${input.to}`);
  }
}
