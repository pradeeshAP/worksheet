import type { Response } from "express";

export const ACCESS_TOKEN_COOKIE = "access_token";
export const REFRESH_TOKEN_COOKIE = "refresh_token";

export interface CookieEnv {
  isProduction: boolean;
  cookieDomain?: string;
}

function baseCookieOptions(env: CookieEnv) {
  return {
    httpOnly: true,
    secure: env.isProduction,
    sameSite: "strict" as const,
    domain: env.cookieDomain || undefined,
    path: "/",
  };
}

export function setAccessTokenCookie(res: Response, token: string, env: CookieEnv, maxAgeMs: number) {
  res.cookie(ACCESS_TOKEN_COOKIE, token, { ...baseCookieOptions(env), maxAge: maxAgeMs });
}

export function setRefreshTokenCookie(res: Response, token: string, env: CookieEnv, maxAgeMs: number) {
  res.cookie(REFRESH_TOKEN_COOKIE, token, { ...baseCookieOptions(env), maxAge: maxAgeMs });
}

export function clearAuthCookies(res: Response, env: CookieEnv) {
  res.clearCookie(ACCESS_TOKEN_COOKIE, baseCookieOptions(env));
  res.clearCookie(REFRESH_TOKEN_COOKIE, baseCookieOptions(env));
}
