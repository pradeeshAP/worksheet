import { BadRequestException, Injectable, Logger, NotFoundException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import * as argon2 from "argon2";
import { PrismaService } from "../prisma/prisma.service";
import { MailService } from "../mail/mail.service";
import { generateSecureToken, hashToken } from "../common/secure-token";
import { validatePasswordPolicy } from "../common/password-policy";
import type { Env } from "../config/env.schema";

@Injectable()
export class ActivationService {
  private readonly logger = new Logger("Activation");

  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
    private readonly config: ConfigService<Env, true>
  ) {}

  async createInvite(employeeId: string, createdById: string) {
    const employee = await this.prisma.employee.findUniqueOrThrow({ where: { id: employeeId } });
    const ttlHours = this.config.get("ACTIVATION_TOKEN_TTL_HOURS", { infer: true });
    const expiresAt = new Date(Date.now() + ttlHours * 60 * 60 * 1000);
    const rawToken = generateSecureToken(32);

    await this.prisma.activationToken.create({
      data: { employeeId, tokenHash: hashToken(rawToken), expiresAt, createdById },
    });

    const activationUrl = `${this.config.get("APP_DOMAIN", { infer: true })}/activate/${rawToken}`;
    await this.mail.sendActivationEmail({ to: employee.email, name: employee.name, activationUrl, expiresAt });
    this.logger.log(`Activation invite created for ${employee.email} (${employeeId}), expires ${expiresAt.toISOString()}`);
  }

  async resendInvite(employeeId: string, createdById: string) {
    const employee = await this.prisma.employee.findUniqueOrThrow({ where: { id: employeeId } });
    if (employee.status !== "invited") {
      throw new BadRequestException("This employee has already activated their account.");
    }
    // Resend invalidates the previous token first — only one live token per employee at a time.
    await this.prisma.activationToken.updateMany({ where: { employeeId, usedAt: null }, data: { usedAt: new Date() } });
    await this.createInvite(employeeId, createdById);
  }

  private async findValidToken(rawToken: string) {
    const tokenHash = hashToken(rawToken);
    const token = await this.prisma.activationToken.findUnique({ where: { tokenHash } });
    // Generic 404 whether the token is unknown, already used, or expired —
    // never leak which case it was.
    if (!token || token.usedAt || token.expiresAt < new Date()) {
      throw new NotFoundException("This activation link is invalid or has expired.");
    }
    return token;
  }

  async preview(rawToken: string) {
    const token = await this.findValidToken(rawToken);
    const employee = await this.prisma.employee.findUniqueOrThrow({ where: { id: token.employeeId } });
    return {
      email: employee.email,
      employeeId: employee.employeeId,
      name: employee.name,
      designation: employee.designation,
      department: employee.department,
    };
  }

  async complete(rawToken: string, password: string, confirmPassword: string) {
    // Token lookup fails first (generic 404) — confirms we never leak which check failed first.
    const token = await this.findValidToken(rawToken);
    if (password !== confirmPassword) {
      throw new BadRequestException("Passwords don't match.");
    }
    const employee = await this.prisma.employee.findUniqueOrThrow({ where: { id: token.employeeId } });

    const policyErrors = validatePasswordPolicy(password, { email: employee.email, name: employee.name });
    if (policyErrors.length > 0) throw new BadRequestException(policyErrors.join(" "));

    const passwordHash = await argon2.hash(password, { type: argon2.argon2id });

    await this.prisma.$transaction([
      this.prisma.employee.update({
        where: { id: employee.id },
        data: { passwordHash, status: "active", activatedAt: new Date(), passwordLastReset: new Date() },
      }),
      this.prisma.activationToken.update({ where: { id: token.id }, data: { usedAt: new Date() } }),
    ]);

    this.logger.log(`Employee activated: ${employee.email} (${employee.id})`);
  }
}
