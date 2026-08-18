import { Injectable, UnauthorizedException } from "@nestjs/common";
import { PassportStrategy } from "@nestjs/passport";
import { ConfigService } from "@nestjs/config";
import { Strategy } from "passport-jwt";
import type { Request } from "express";
import { PrismaService } from "../../prisma/prisma.service";
import { ACCESS_TOKEN_COOKIE } from "../cookies.util";
import type { AccessTokenPayload, AuthenticatedUser } from "../auth.types";
import type { Env } from "../../config/env.schema";
import type { WorkVisibility } from "../../common/domain-types";

function extractFromCookie(req: Request): string | null {
  return req?.cookies?.[ACCESS_TOKEN_COOKIE] ?? null;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService<Env, true>
  ) {
    super({
      jwtFromRequest: extractFromCookie,
      ignoreExpiration: false,
      secretOrKey: config.get("JWT_ACCESS_SECRET", { infer: true }),
    });
  }

  async validate(payload: AccessTokenPayload): Promise<AuthenticatedUser> {
    const employee = await this.prisma.employee.findUnique({ where: { id: payload.sub } });
    // Re-checked against the live row (not the JWT's own claims) on every
    // request: a disabled/deleted employee's still-valid access token must
    // stop working immediately, not linger until it naturally expires.
    if (!employee || employee.status !== "active") {
      throw new UnauthorizedException("Session is no longer valid.");
    }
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
}
