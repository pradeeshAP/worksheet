import { BadRequestException, ForbiddenException, Injectable, UnauthorizedException } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { ConfigService } from "@nestjs/config";
import * as argon2 from "argon2";
import type { Employee } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { LoginThrottleService } from "./login-throttle.service";
import { MailService } from "../mail/mail.service";
import { generateSecureToken, hashToken } from "../common/secure-token";
import { validatePasswordPolicy } from "../common/password-policy";
import type { AccessTokenPayload, AuthenticatedUser } from "./auth.types";
import type { Env } from "../config/env.schema";
import type { WorkVisibility } from "../common/domain-types";

const PASSWORD_RESET_TOKEN_TTL_MS = 30 * 60 * 1000;

export interface IssuedTokens {
  accessToken: string;
  refreshToken: string;
  accessTokenMaxAgeMs: number;
  refreshTokenMaxAgeMs: number;
}

export interface RequestMeta {
  userAgent?: string;
  ipAddress?: string;
}

const GENERIC_LOGIN_ERROR = "Incorrect email or password.";

function parseDevice(userAgent: string | null | undefined): string {
  if (!userAgent) return "Unknown device";
  if (/iphone/i.test(userAgent)) return "iPhone";
  if (/android/i.test(userAgent)) return "Android";
  if (/mac/i.test(userAgent)) return "Mac";
  if (/windows/i.test(userAgent)) return "Windows";
  return "Unknown device";
}

function parseBrowser(userAgent: string | null | undefined): string {
  if (!userAgent) return "Unknown browser";
  if (/edg\//i.test(userAgent)) return "Edge";
  if (/chrome\//i.test(userAgent)) return "Chrome";
  if (/firefox\//i.test(userAgent)) return "Firefox";
  if (/safari\//i.test(userAgent)) return "Safari";
  return "Unknown browser";
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService<Env, true>,
    private readonly loginThrottle: LoginThrottleService,
    private readonly mail: MailService
  ) {}

  toAuthenticatedUser(employee: Employee): AuthenticatedUser {
    return {
      id: employee.id,
      employeeId: employee.employeeId,
      email: employee.email,
      name: employee.name,
      role: employee.role,
      status: employee.status,
      permissions: employee.permissions as unknown as AuthenticatedUser["permissions"],
      workVisibility: employee.workVisibility as unknown as WorkVisibility,
      teamId: employee.teamId,
    };
  }

  private async issueTokens(employee: Employee, meta: RequestMeta): Promise<IssuedTokens> {
    const accessPayload: AccessTokenPayload = { sub: employee.id, email: employee.email, role: employee.role };
    const accessTokenMaxAgeMs = this.config.get("JWT_ACCESS_EXPIRES_IN_MS", { infer: true });
    const accessToken = this.jwt.sign(accessPayload, {
      secret: this.config.get("JWT_ACCESS_SECRET", { infer: true }),
      expiresIn: this.config.get("JWT_ACCESS_EXPIRES_IN", { infer: true }),
    });

    // Opaque random token, not a JWT: only its hash is persisted, so a DB
    // leak alone can never be replayed as a live session.
    const rawRefreshToken = generateSecureToken(48);
    const refreshTokenMaxAgeMs = this.config.get("JWT_REFRESH_EXPIRES_IN_MS", { infer: true });
    await this.prisma.refreshToken.create({
      data: {
        employeeId: employee.id,
        tokenHash: hashToken(rawRefreshToken),
        expiresAt: new Date(Date.now() + refreshTokenMaxAgeMs),
        userAgent: meta.userAgent,
        ipAddress: meta.ipAddress,
      },
    });

    return { accessToken, refreshToken: rawRefreshToken, accessTokenMaxAgeMs, refreshTokenMaxAgeMs };
  }

  async login(email: string, password: string, meta: RequestMeta) {
    const normalizedEmail = email.trim().toLowerCase();
    if (this.loginThrottle.isLocked(normalizedEmail)) {
      throw new UnauthorizedException("Too many failed attempts. Try again in a few minutes.");
    }

    const employee = await this.prisma.employee.findUnique({ where: { email: normalizedEmail } });
    // Same generic error for "no such account" and "wrong password" —
    // distinguishing them lets an attacker enumerate real email addresses.
    if (!employee || !employee.passwordHash) {
      this.loginThrottle.recordFailure(normalizedEmail);
      throw new UnauthorizedException(GENERIC_LOGIN_ERROR);
    }

    const passwordOk = await argon2.verify(employee.passwordHash, password);
    if (!passwordOk) {
      this.loginThrottle.recordFailure(normalizedEmail);
      throw new UnauthorizedException(GENERIC_LOGIN_ERROR);
    }

    if (employee.status !== "active") {
      throw new UnauthorizedException(GENERIC_LOGIN_ERROR);
    }

    this.loginThrottle.recordSuccess(normalizedEmail);
    const tokens = await this.issueTokens(employee, meta);
    return { employee, tokens };
  }

  async refresh(rawRefreshToken: string, meta: RequestMeta) {
    const tokenHash = hashToken(rawRefreshToken);
    const existing = await this.prisma.refreshToken.findUnique({ where: { tokenHash } });
    if (!existing || existing.revokedAt || existing.expiresAt < new Date()) {
      throw new UnauthorizedException("Session expired. Please log in again.");
    }

    const employee = await this.prisma.employee.findUnique({ where: { id: existing.employeeId } });
    if (!employee || employee.status !== "active") {
      throw new UnauthorizedException("Session is no longer valid.");
    }

    // Rotate on every use: the old token is revoked the instant it's
    // redeemed, so a stolen-but-not-yet-used refresh token becomes
    // worthless the moment the real owner refreshes first.
    await this.prisma.refreshToken.update({ where: { id: existing.id }, data: { revokedAt: new Date() } });

    const tokens = await this.issueTokens(employee, meta);
    return { employee, tokens };
  }

  async logout(rawRefreshToken: string | undefined) {
    if (!rawRefreshToken) return;
    const tokenHash = hashToken(rawRefreshToken);
    await this.prisma.refreshToken.updateMany({ where: { tokenHash, revokedAt: null }, data: { revokedAt: new Date() } });
  }

  /** Called automatically when an employee is disabled/deleted, or changes their password. */
  async revokeAllSessions(employeeId: string) {
    await this.prisma.refreshToken.updateMany({ where: { employeeId, revokedAt: null }, data: { revokedAt: new Date() } });
  }

  async changePassword(
    employeeId: string,
    currentPassword: string,
    newPassword: string,
    confirmNewPassword: string,
    currentRefreshToken?: string
  ) {
    if (newPassword !== confirmNewPassword) {
      throw new BadRequestException("Passwords don't match.");
    }
    const employee = await this.prisma.employee.findUnique({ where: { id: employeeId } });
    if (!employee || !employee.passwordHash) throw new BadRequestException("Account not found.");

    // Never trust an authenticated session alone — the current password is
    // required even though the caller is already logged in.
    const currentOk = await argon2.verify(employee.passwordHash, currentPassword);
    if (!currentOk) throw new BadRequestException("Current password is incorrect.");

    const policyErrors = validatePasswordPolicy(newPassword, { email: employee.email, name: employee.name });
    if (policyErrors.length > 0) throw new BadRequestException(policyErrors.join(" "));

    const passwordHash = await argon2.hash(newPassword, { type: argon2.argon2id });
    await this.prisma.employee.update({ where: { id: employeeId }, data: { passwordHash, passwordLastReset: new Date() } });

    // Revoke every *other* session, keep the one making this request alive.
    const currentHash = currentRefreshToken ? hashToken(currentRefreshToken) : null;
    await this.prisma.refreshToken.updateMany({
      where: { employeeId, revokedAt: null, ...(currentHash ? { tokenHash: { not: currentHash } } : {}) },
      data: { revokedAt: new Date() },
    });
  }

  async listSessions(employeeId: string, currentRefreshToken?: string) {
    const currentHash = currentRefreshToken ? hashToken(currentRefreshToken) : null;
    const sessions = await this.prisma.refreshToken.findMany({
      where: { employeeId, revokedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: "desc" },
    });
    return sessions.map((s) => ({
      id: s.id,
      device: parseDevice(s.userAgent),
      browser: parseBrowser(s.userAgent),
      // Raw IP, not resolved to a real geographic location — no geo provider wired up.
      location: s.ipAddress ?? "Unknown",
      ip: s.ipAddress ?? "Unknown",
      lastActive: s.createdAt,
      current: s.tokenHash === currentHash,
    }));
  }

  async revokeSession(employeeId: string, sessionId: string) {
    const session = await this.prisma.refreshToken.findUnique({ where: { id: sessionId } });
    if (!session || session.employeeId !== employeeId) throw new ForbiddenException("Session not found.");
    await this.prisma.refreshToken.update({ where: { id: sessionId }, data: { revokedAt: new Date() } });
  }

  /**
   * Always resolves the same way regardless of whether the email matches a
   * real, active account — the caller (and the frontend) can't distinguish
   * "email sent" from "no such account", which is what stops this endpoint
   * from being usable to enumerate real employee emails.
   */
  async requestPasswordReset(email: string) {
    const employee = await this.prisma.employee.findUnique({ where: { email: email.trim().toLowerCase() } });
    if (!employee || employee.status !== "active" || !employee.passwordHash) return;

    // Invalidate any previous still-live token first — only one usable reset link at a time.
    await this.prisma.passwordResetToken.updateMany({
      where: { employeeId: employee.id, usedAt: null },
      data: { usedAt: new Date() },
    });

    const rawToken = generateSecureToken(32);
    const expiresAt = new Date(Date.now() + PASSWORD_RESET_TOKEN_TTL_MS);
    await this.prisma.passwordResetToken.create({
      data: { employeeId: employee.id, tokenHash: hashToken(rawToken), expiresAt },
    });

    const resetUrl = `${this.config.get("APP_DOMAIN", { infer: true })}/reset-password?token=${rawToken}`;
    await this.mail.sendPasswordResetEmail({ to: employee.email, name: employee.name, resetUrl, expiresAt });
  }

  async resetPassword(rawToken: string, password: string, confirmPassword: string) {
    const tokenHash = hashToken(rawToken);
    const token = await this.prisma.passwordResetToken.findUnique({ where: { tokenHash } });
    // Generic 404-equivalent (thrown as BadRequest, matching the rest of
    // this flow's error shape) whether the token is unknown, already used,
    // or expired — never leak which case it was. Checked before the
    // password-match check for the same reason activation does it in this
    // order: a bogus token should never leak whether the passwords typed
    // alongside it happened to match.
    if (!token || token.usedAt || token.expiresAt < new Date()) {
      throw new BadRequestException("This reset link is invalid or has expired.");
    }
    if (password !== confirmPassword) {
      throw new BadRequestException("Passwords don't match.");
    }

    const employee = await this.prisma.employee.findUniqueOrThrow({ where: { id: token.employeeId } });
    const policyErrors = validatePasswordPolicy(password, { email: employee.email, name: employee.name });
    if (policyErrors.length > 0) throw new BadRequestException(policyErrors.join(" "));

    const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
    await this.prisma.$transaction([
      this.prisma.employee.update({ where: { id: employee.id }, data: { passwordHash, passwordLastReset: new Date() } }),
      this.prisma.passwordResetToken.update({ where: { id: token.id }, data: { usedAt: new Date() } }),
    ]);

    // A password reset means every existing session's credential is now
    // stale by definition — kill them all, including whatever session (if
    // any) issued this request.
    await this.revokeAllSessions(employee.id);
  }
}
