import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post, Req, Res, UnauthorizedException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Throttle } from "@nestjs/throttler";
import type { Request, Response } from "express";
import { AuthService } from "./auth.service";
import { Public } from "../common/decorators/public.decorator";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { ZodValidationPipe } from "../common/pipes/zod-validation.pipe";
import { loginSchema, type LoginDto } from "./dto/login.dto";
import { changePasswordSchema, type ChangePasswordDto } from "./dto/change-password.dto";
import { forgotPasswordSchema, type ForgotPasswordDto } from "./dto/forgot-password.dto";
import { resetPasswordSchema, type ResetPasswordDto } from "./dto/reset-password.dto";
import { REFRESH_TOKEN_COOKIE, clearAuthCookies, setAccessTokenCookie, setRefreshTokenCookie, type CookieEnv } from "./cookies.util";
import { generateCsrfToken } from "../common/csrf";
import type { AuthenticatedUser } from "./auth.types";
import type { Env } from "../config/env.schema";
import type { IssuedTokens } from "./auth.service";

function requestMeta(req: Request) {
  return { userAgent: req.headers["user-agent"], ipAddress: req.ip };
}

@Controller("auth")
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly config: ConfigService<Env, true>
  ) {}

  private cookieEnv(): CookieEnv {
    return {
      isProduction: this.config.get("NODE_ENV", { infer: true }) === "production",
      cookieDomain: this.config.get("COOKIE_DOMAIN", { infer: true }),
    };
  }

  private applyTokens(res: Response, tokens: IssuedTokens) {
    const env = this.cookieEnv();
    setAccessTokenCookie(res, tokens.accessToken, env, tokens.accessTokenMaxAgeMs);
    setRefreshTokenCookie(res, tokens.refreshToken, env, tokens.refreshTokenMaxAgeMs);
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post("login")
  @HttpCode(HttpStatus.OK)
  async login(
    @Body(new ZodValidationPipe(loginSchema)) body: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response
  ) {
    const { employee, tokens } = await this.auth.login(body.email, body.password, requestMeta(req));
    this.applyTokens(res, tokens);
    return { user: this.auth.toAuthenticatedUser(employee) };
  }

  @Public()
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @Post("refresh")
  @HttpCode(HttpStatus.OK)
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const rawRefreshToken = req.cookies?.[REFRESH_TOKEN_COOKIE];
    if (!rawRefreshToken) throw new UnauthorizedException("No session to refresh.");
    const { employee, tokens } = await this.auth.refresh(rawRefreshToken, requestMeta(req));
    this.applyTokens(res, tokens);
    return { user: this.auth.toAuthenticatedUser(employee) };
  }

  @Public()
  @Post("logout")
  @HttpCode(HttpStatus.OK)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const rawRefreshToken = req.cookies?.[REFRESH_TOKEN_COOKIE];
    await this.auth.logout(rawRefreshToken);
    clearAuthCookies(res, this.cookieEnv());
    return { ok: true };
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post("forgot-password")
  @HttpCode(HttpStatus.OK)
  async forgotPassword(@Body(new ZodValidationPipe(forgotPasswordSchema)) body: ForgotPasswordDto) {
    await this.auth.requestPasswordReset(body.email);
    // Always the same response whether or not the email matched a real
    // account — see the comment on AuthService.requestPasswordReset.
    return { ok: true };
  }

  @Public()
  @Throttle({ default: { limit: 8, ttl: 60_000 } })
  @Post("reset-password")
  @HttpCode(HttpStatus.OK)
  async resetPassword(@Body(new ZodValidationPipe(resetPasswordSchema)) body: ResetPasswordDto) {
    await this.auth.resetPassword(body.token, body.password, body.confirmPassword);
    return { ok: true };
  }

  @Get("me")
  me(@CurrentUser() user: AuthenticatedUser) {
    return { user };
  }

  /**
   * Mints the double-submit CSRF cookie + token pair the frontend must echo
   * back as `x-csrf-token`. Always overwrites any existing CSRF cookie
   * rather than the library's default of trying to reuse+revalidate one:
   * with `overwrite: false` (the default), a stale cookie left over from
   * an earlier session — e.g. after the access token silently rotates via
   * /auth/refresh, which changes the session identifier this token is bound
   * to — makes `generateToken` throw instead of just minting a fresh one,
   * permanently breaking every CSRF-protected action until the cookie is
   * cleared by hand. Found live, not by inspection.
   */
  @Public()
  @Get("csrf-token")
  csrfToken(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    return { csrfToken: generateCsrfToken(req, res, true) };
  }

  @Throttle({ default: { limit: 8, ttl: 60_000 } })
  @Post("change-password")
  @HttpCode(HttpStatus.OK)
  async changePassword(
    @Body(new ZodValidationPipe(changePasswordSchema)) body: ChangePasswordDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: Request
  ) {
    await this.auth.changePassword(
      user.id,
      body.currentPassword,
      body.newPassword,
      body.confirmNewPassword,
      req.cookies?.[REFRESH_TOKEN_COOKIE]
    );
    return { ok: true };
  }

  @Get("sessions")
  listSessions(@CurrentUser() user: AuthenticatedUser, @Req() req: Request) {
    return this.auth.listSessions(user.id, req.cookies?.[REFRESH_TOKEN_COOKIE]);
  }

  @Delete("sessions/:id")
  @HttpCode(HttpStatus.NO_CONTENT)
  async revokeSession(@Param("id") id: string, @CurrentUser() user: AuthenticatedUser) {
    await this.auth.revokeSession(user.id, id);
  }
}
